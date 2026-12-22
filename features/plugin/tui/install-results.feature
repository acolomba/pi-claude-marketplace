Feature: Plugin TUI install results

  The browser reports warnings, refusals and failures without losing the install result.
  Local plugins and competing writes exercise inspection, installation and refresh in Pi.

  Scenario: A successful install reports its missing agent companion
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the agent "helper" described as "Helps with the task." with this body:
      """
      Help with the task.
      """
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      Agents · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ Install
      """
    When the user presses "Enter" in the plugin browser
    Then the browser reports "requires pi-subagents" and "Install pi-subagents" with reload
    Then the browser reports "✓ Installed app." and "❯ Info" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-app-helper.md" with this text:
      """
      ---
      name: app:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-app-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: true
      advertise: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: app
        sourceAgent: helper
        sourcePath: {home}/marketplaces/tools/plugins/app/agents/helper.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Help with the task.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the browser and typed installations match before and after reload

  Scenario: A plugin that installs disabled stays disabled on another Enter
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {"name":"tools","owner":{"name":"features"},"plugins":[{"name":"app","source":"./plugins/app","version":"1.0.0","defaultEnabled":false}]}
      """
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given pi traces plugin picker file operations
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home expecting a disabled install
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ Install
      """
    When the user starts tracing the confirmation
    When the user presses "Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Enable plugin
      Uninstall
      ❯ Info
      ✓ Installed app. This plugin installs disabled. Choose Enable plugin to use its components.
      """
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◍ app@tools [project]
      Version: 1.0.0
      Status: disabled
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the browser and typed installations match before and after reload
    Then both scopes' declarations and staged files are unchanged
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: An install warning stays with the installed plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" ships a package.json and the lockfile "yarn.lock"
    Given the marketplace "tools" is added to the user scope
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the user scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "yarn or pnpm lockfile" with reload
    Then the plugin "app" installed in the user scope has no npm packages
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the browser and typed installations match before and after reload

  Scenario: A dependency already installed is reported as skipped
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "Skipped lib@tools (already installed)" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
    Then the staged project skill of "lib" is unchanged
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the browser and typed installations match before and after reload

  Scenario: A concurrent install in the same layer is refused without another write
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user has run "/claude:plugin install app@tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Already installed in project scope" and "Disable plugin" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A no-op never reports a new installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    When the user has run "/claude:plugin disable app@tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "already disabled" and "Enable plugin" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A changed generation blocks the confirmed install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the installation record of the project scope is rewritten with a schema version this release does not read
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "/claude:plugin reset" and "project" without reload
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: An unavailable inspection replaces installation choices with Info
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    When the marketplace "tools" no longer holds the files of the plugin "app"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "‹ Info" and "app" without reload
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  @mcp
  Scenario: A failed install leaves the browser usable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given a directory blocks the mcp-adapter.json file of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Install failed for app" and "EISDIR" without reload
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins
    When the user presses "Escape Down Enter" in the plugin browser
    Then the browser reports "‹ lib" and "❯ Install" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A failed refresh cannot erase the installation result
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user file "claude-plugins.local.json" becomes unreadable
    When the pending browser read finishes
    Then the browser reports "✓ Installed app." and "Could not refresh" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user repairs the unreadable configuration
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the browser reports "app (installed)" and "[project]" without reload
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
