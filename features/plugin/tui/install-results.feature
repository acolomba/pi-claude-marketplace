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
      {requires pi-subagents} Runtime requirement; installation can proceed.
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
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
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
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
      Components: Skills
      Enable plugin
      Update now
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

  Scenario: A long installation result keeps its last warning reachable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | app    | 1.0.0   | lib-01, lib-02, lib-03, lib-04, lib-05, lib-06, lib-07, lib-08, lib-09, lib-10, lib-11 |
      | lib-01 | 1.0.0   |              |
      | lib-02 | 1.0.0   |              |
      | lib-03 | 1.0.0   |              |
      | lib-04 | 1.0.0   |              |
      | lib-05 | 1.0.0   |              |
      | lib-06 | 1.0.0   |              |
      | lib-07 | 1.0.0   |              |
      | lib-08 | 1.0.0   |              |
      | lib-09 | 1.0.0   |              |
      | lib-10 | 1.0.0   |              |
      | lib-11 | 1.0.0   |              |
    Given the published plugin "app" of the marketplace "tools" has two agents named "helper"
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the user has run "/claude:plugin install lib-01@tools --scope project"
    Given the user has run "/claude:plugin install lib-02@tools --scope project"
    Given the user has run "/claude:plugin install lib-03@tools --scope project"
    Given the user has run "/claude:plugin install lib-04@tools --scope project"
    Given the user has run "/claude:plugin install lib-05@tools --scope project"
    Given the user has run "/claude:plugin install lib-06@tools --scope project"
    Given the user has run "/claude:plugin install lib-07@tools --scope project"
    Given the user has run "/claude:plugin install lib-08@tools --scope project"
    Given the user has run "/claude:plugin install lib-09@tools --scope project"
    Given the user has run "/claude:plugin install lib-10@tools --scope project"
    Given the user has run "/claude:plugin install lib-11@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the plugin picker terminal is 60 columns by 20 rows
    Then the plugin browser shows these rows:
      """
      ❯ ○ app  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "❯ Install" and "Agents · supported" without reload
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills, Agents
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ See Messages. Installed app. Running agents requires
      pi-subagents. Install pi-subagents to use them. Skippe…
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the browser reports "‹ Info" and "● app@tools [project]" with reload
    When the user presses "Escape Escape Right Right Right Enter End" in the plugin browser
    When the user resizes pi's terminal to 100 columns and 32 rows
    Then the last warning about "agent source" completes this message:
      """
      Installed app.
      Running agents requires pi-subagents. Install pi-subagents to use them.
      Skipped lib-01@tools (already installed)
      Skipped lib-02@tools (already installed)
      Skipped lib-03@tools (already installed)
      Skipped lib-04@tools (already installed)
      Skipped lib-05@tools (already installed)
      Skipped lib-06@tools (already installed)
      Skipped lib-07@tools (already installed)
      Skipped lib-08@tools (already installed)
      Skipped lib-09@tools (already installed)
      Skipped lib-10@tools (already installed)
      Skipped lib-11@tools (already installed)
      ⚠ Plugin "app" [project] installed; 1 declared component has a note.
      agent source "helper" at "[redacted path]
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | lib-01@tools | 1.0.0   | true    |
      | lib-02@tools | 1.0.0   | true    |
      | lib-03@tools | 1.0.0   | true    |
      | lib-04@tools | 1.0.0   | true    |
      | lib-05@tools | 1.0.0   | true    |
      | lib-06@tools | 1.0.0   | true    |
      | lib-07@tools | 1.0.0   | true    |
      | lib-08@tools | 1.0.0   | true    |
      | lib-09@tools | 1.0.0   | true    |
      | lib-10@tools | 1.0.0   | true    |
      | lib-11@tools | 1.0.0   | true    |
    Then the staged project skill of "lib-01" is unchanged
    Then the staged project skill of "lib-02" is unchanged
    Then the staged project skill of "lib-03" is unchanged
    Then the staged project skill of "lib-04" is unchanged
    Then the staged project skill of "lib-05" is unchanged
    Then the staged project skill of "lib-06" is unchanged
    Then the staged project skill of "lib-07" is unchanged
    Then the staged project skill of "lib-08" is unchanged
    Then the staged project skill of "lib-09" is unchanged
    Then the staged project skill of "lib-10" is unchanged
    Then the staged project skill of "lib-11" is unchanged
    Then the config and installation record bytes of the user scope are unchanged
    Then the browser and typed installations match before and after reload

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
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the marketplace "tools" no longer holds the files of the plugin "app"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Status: unavailable" and "⊘ source missing" without reload
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ⊘ app@tools [project]
      Version: 1.0.0
      Status: unavailable
      No description provided.
      ⊘ source missing
      Partial cannot override this unavailable result.
      """
    When the user presses enter on the read-only info page
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ⊘ app@tools [project]
      Version: 1.0.0
      Status: unavailable
      No description provided.
      ⊘ source missing
      Partial cannot override this unavailable result.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  @mcp
  Scenario: An install that finds the plugin unavailable shows the reason
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin fetch app@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@gits
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the git repository "app" adds this file ".claude-plugin/plugin.json" to the plugin "app":
      """
      {"name": "app", "version": "1.0.0", "mcpServers": {"broken": {"type": "bogus"}}}
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ⊘ app@gits [project]
      Version: 1.0.0
      Status: unavailable
      No description provided.
      Skills · supported
      ⊘ malformed mcp
      Partial cannot override this unavailable result.
      ⊘ This plugin is unavailable and cannot be installed.
      """
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ⊘ unavailable
      Marketplace:  gits
      Version:      1.0.0
      malformed mcp
      Components: Skills
      ❯ Fetch
      Info
      """
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      This plugin is unavailable and cannot be installed.
      malformed mcp
      Scope: [project]
      /claude:plugin install app@gits --scope project
      ❯ Open plugin
      Dismiss message
      """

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
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user file "claude-plugins.local.json" becomes unreadable
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      ✓ Installed app. Could not refresh the browser. Close it and try again.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed app. Could not refresh the browser. Close it and try again.
      Scope: [project]
      /claude:plugin install app@tools --scope project
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user repairs the unreadable configuration
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A delayed marketplace refresh shows the installation result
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
    Given the terminal delays the marketplace refresh after installation
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ spare [user]
      0 available -- {home}/marketplaces/spare
      tools [project]
      1 available -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      0 available -- {home}/marketplaces/spare
      ❯ tools [project]
      1 available -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (1)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills, Agents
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
      Agents · supported
      {requires pi-subagents} Runtime requirement; installation can proceed.
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user confirms the installation and waits for the marketplace refresh
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills, Agents
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app. Running agents requires pi-subagents. Install pi-subagents to use them.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   app
      Autoupdate:  off
      ❯ Browse plugins (1)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      0 available -- {home}/marketplaces/spare
      ❯ tools [project]
      1 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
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
    Then the browser and typed installations match before and after reload
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: Down during a marketplace refresh preserves the short result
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
    Given the terminal delays the marketplace refresh after installation
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ spare [user]
      0 available -- {home}/marketplaces/spare
      tools [project]
      1 available -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      0 available -- {home}/marketplaces/spare
      ❯ tools [project]
      1 available -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (1)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills, Agents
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
      Agents · supported
      {requires pi-subagents} Runtime requirement; installation can proceed.
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user confirms the installation and presses "Down" during the marketplace refresh
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills, Agents
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app. Running agents requires pi-subagents. Install pi-subagents to use them.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   app
      Autoupdate:  off
      ❯ Browse plugins (1)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      0 available -- {home}/marketplaces/spare
      ❯ tools [project]
      1 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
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
    Then the browser and typed installations match before and after reload
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: Down during a marketplace refresh preserves the last warning
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | app    | 1.0.0   | lib-01, lib-02, lib-03, lib-04, lib-05, lib-06, lib-07, lib-08, lib-09, lib-10, lib-11 |
      | lib-01 | 1.0.0   |              |
      | lib-02 | 1.0.0   |              |
      | lib-03 | 1.0.0   |              |
      | lib-04 | 1.0.0   |              |
      | lib-05 | 1.0.0   |              |
      | lib-06 | 1.0.0   |              |
      | lib-07 | 1.0.0   |              |
      | lib-08 | 1.0.0   |              |
      | lib-09 | 1.0.0   |              |
      | lib-10 | 1.0.0   |              |
      | lib-11 | 1.0.0   |              |
    Given the published plugin "app" of the marketplace "tools" has two agents named "helper"
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the user has run "/claude:plugin install lib-01@tools --scope project"
    Given the user has run "/claude:plugin install lib-02@tools --scope project"
    Given the user has run "/claude:plugin install lib-03@tools --scope project"
    Given the user has run "/claude:plugin install lib-04@tools --scope project"
    Given the user has run "/claude:plugin install lib-05@tools --scope project"
    Given the user has run "/claude:plugin install lib-06@tools --scope project"
    Given the user has run "/claude:plugin install lib-07@tools --scope project"
    Given the user has run "/claude:plugin install lib-08@tools --scope project"
    Given the user has run "/claude:plugin install lib-09@tools --scope project"
    Given the user has run "/claude:plugin install lib-10@tools --scope project"
    Given the user has run "/claude:plugin install lib-11@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    Given the terminal delays the marketplace refresh after installation
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lib-01 (installed)  @tools  [project]
      ● lib-02 (installed)  @tools  [project]
      ● lib-03 (installed)  @tools  [project]
      ● lib-04 (installed)  @tools  [project]
      ● lib-05 (installed)  @tools  [project]
      ● lib-06 (installed)  @tools  [project]
      ● lib-07 (installed)  @tools  [project]
      ● lib-08 (installed)  @tools  [project]
      ● lib-09 (installed)  @tools  [project]
      ● lib-10 (installed)  @tools  [project]
      ● lib-11 (installed)  @tools  [project]
      1\u201311 of 11
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ spare [user]
      0 available -- {home}/marketplaces/spare
      tools [project]
      12 available • 11 installed -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      0 available -- {home}/marketplaces/spare
      ❯ tools [project]
      12 available • 11 installed -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   12 plugins
      Installed:   lib-01, lib-02, lib-03, lib-04, lib-05, lib-06, lib-07, lib-08, lib-09, lib-10, lib-11
      Autoupdate:  off
      ❯ Browse plugins (12)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ● lib-01 (installed)  [project]
      ● lib-02 (installed)  [project]
      ● lib-03 (installed)  [project]
      ● lib-04 (installed)  [project]
      ● lib-05 (installed)  [project]
      ● lib-06 (installed)  [project]
      ● lib-07 (installed)  [project]
      ● lib-08 (installed)  [project]
      ● lib-09 (installed)  [project]
      ● lib-10 (installed)  [project]
      ● lib-11 (installed)  [project]
      1\u201312 of 12
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills, Agents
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
      Agents · supported
      {requires pi-subagents} Runtime requirement; installation can proceed.
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the plugin picker terminal is 60 columns by 20 rows
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      Agents · supported
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      Info 1\u20134 of 7
      """
    When the user confirms the installation and presses "Down" during the marketplace refresh
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills, Agents
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ See Messages. Installed app. Running agents requires
      pi-subagents. Install pi-subagents to use them. Skippe…
      Changes applied. Reload now ^R
      """
    When the user resizes pi's terminal to 240 columns and 40 rows
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      ● lib-01 (installed)  [project]
      ● lib-02 (installed)  [project]
      ● lib-03 (installed)  [project]
      ● lib-04 (installed)  [project]
      ● lib-05 (installed)  [project]
      ● lib-06 (installed)  [project]
      ● lib-07 (installed)  [project]
      ● lib-08 (installed)  [project]
      ● lib-09 (installed)  [project]
      ● lib-10 (installed)  [project]
      ● lib-11 (installed)  [project]
      1\u201312 of 12   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   12 plugins
      Installed:   app, lib-01, lib-02, lib-03, lib-04, lib-05, lib-06, lib-07, lib-08, lib-09, lib-10, lib-11
      Autoupdate:  off
      ❯ Browse plugins (12)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      0 available -- {home}/marketplaces/spare
      ❯ tools [project]
      12 available • 12 installed -- {home}/marketplaces/tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Right Enter End" in the plugin browser
    Then the last warning about "agent source" completes this message:
      """
      Installed app.
      Running agents requires pi-subagents. Install pi-subagents to use them.
      Skipped lib-01@tools (already installed)
      Skipped lib-02@tools (already installed)
      Skipped lib-03@tools (already installed)
      Skipped lib-04@tools (already installed)
      Skipped lib-05@tools (already installed)
      Skipped lib-06@tools (already installed)
      Skipped lib-07@tools (already installed)
      Skipped lib-08@tools (already installed)
      Skipped lib-09@tools (already installed)
      Skipped lib-10@tools (already installed)
      Skipped lib-11@tools (already installed)
      ⚠ Plugin "app" [project] installed; 1 declared component has a note.
      agent source "helper" at "[redacted path]
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | lib-01@tools |
      | lib-02@tools |
      | lib-03@tools |
      | lib-04@tools |
      | lib-05@tools |
      | lib-06@tools |
      | lib-07@tools |
      | lib-08@tools |
      | lib-09@tools |
      | lib-10@tools |
      | lib-11@tools |
      | app@tools    |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | lib-01@tools | 1.0.0   | true    |
      | lib-02@tools | 1.0.0   | true    |
      | lib-03@tools | 1.0.0   | true    |
      | lib-04@tools | 1.0.0   | true    |
      | lib-05@tools | 1.0.0   | true    |
      | lib-06@tools | 1.0.0   | true    |
      | lib-07@tools | 1.0.0   | true    |
      | lib-08@tools | 1.0.0   | true    |
      | lib-09@tools | 1.0.0   | true    |
      | lib-10@tools | 1.0.0   | true    |
      | lib-11@tools | 1.0.0   | true    |
    Then the staged project skill of "lib-01" is unchanged
    Then the staged project skill of "lib-02" is unchanged
    Then the staged project skill of "lib-03" is unchanged
    Then the staged project skill of "lib-04" is unchanged
    Then the staged project skill of "lib-05" is unchanged
    Then the staged project skill of "lib-06" is unchanged
    Then the staged project skill of "lib-07" is unchanged
    Then the staged project skill of "lib-08" is unchanged
    Then the staged project skill of "lib-09" is unchanged
    Then the staged project skill of "lib-10" is unchanged
    Then the staged project skill of "lib-11" is unchanged
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-app-helper.md" with this text:
      """
      ---
      name: app:helper
      description: The first agent.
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
        sourcePath: {home}/marketplaces/tools/plugins/app/agents/first.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      The first agent.
      """
    Then the browser and typed installations match before and after reload
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: A result names the parts that a dependency loses
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      ⊘ Install failed for app: dependency failed. See Messages.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Install failed for app: dependency failed.
      lib@tools: Plugin "lib" is not installable: unsupported hooks
      Scope: [project]
      /claude:plugin install app@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the user presses "Escape Left Left Left Enter Enter Up Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app. lib@tools: Omitted: unsupported hooks.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An install after the marketplace is gone names the plugin and the reason
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user has run "/claude:plugin marketplace remove tools --scope project"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      ⊘ Install failed for app: marketplace not added.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An install after the catalog lost the plugin names the plugin and the reason
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the marketplace "tools" stops offering the plugin "app"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins in your marketplaces. Add a marketplace, or update the ones you have.
      ⊘ Install failed for app: not in manifest.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
