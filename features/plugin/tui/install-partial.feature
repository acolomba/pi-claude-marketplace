Feature: Plugin TUI install partial

  A plugin can hold parts that Pi leaves out. Its form names them, and only Partial lets Install go on.
  Local plugins and a local git repository with unsupported hooks and servers stand in for published ones.

  @mcp
  Scenario: Partial names what it omits and installs the rest
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "app" of the marketplace "tools" has the file ".mcp.json" with this text:
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ⊖ partially available
      Marketplace:  tools
      Version:      1.0.0
      Install shows what Partial will omit.
      Components: Skills · unsupported: Hook: ConfigChange, MCP server: live
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@tools
      Status: partially available · Version: 1.0.0
      ⊖ Hook: ConfigChange · unsupported
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      ⊘ unsupported mcp
      ⊘ unsupported hooks
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Install
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@tools
      Status: partially available · Version: 1.0.0
      ⊖ Hook: ConfigChange · unsupported
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      ⊘ unsupported mcp
      ⊘ unsupported hooks
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      ⊘ app needs Partial.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◉ partially installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed without its unsupported content; see Info.
      Components: Skills · unsupported: MCP server: live
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app. Omitted: unsupported hooks, unsupported mcp.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed app. Omitted: unsupported hooks, unsupported mcp.
      Scope: [project]
      /claude:plugin install app@tools --scope project --partial
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    Then the project scope stages no hooks and writes no mcp servers
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"

  Scenario: Install without Partial starts no command
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" is added to the project scope
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter End" in the plugin browser
    When the user starts tracing the confirmation
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@tools
      Status: partially available · Version: 1.0.0
      ⊖ Hook: ConfigChange · unsupported
      Skills · supported
      ⊘ unsupported hooks
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      ⊘ app needs Partial.
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 0 times during confirmation

  Scenario: An install keeps the agent's model in its provenance
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these agents:
      | file      | name   | description          | model  | body                |
      | helper.md | helper | Helps with the task. | sonnet | Help with the task. |
    Given the marketplace "tools" is added to the project scope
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
      ❯ Install
      """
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
      ✓ Installed app. Running agents requires pi-subagents. Install pi-subagents to use them.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed app. Running agents requires pi-subagents. Install pi-subagents to use them.
      Scope: [project]
      /claude:plugin install app@tools --scope project
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-app-helper.md" with this text:
      """
      ---
      name: app:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-app-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: app
        sourceAgent: helper
        sourcePath: {home}/marketplaces/tools/plugins/app/agents/helper.md
        originalModel: sonnet
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Help with the task.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Long compatibility text leaves the choices in place
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers "app" with a description of 60 numbered words
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name    | event             | matcher |
      | config  | ConfigChange      |         |
      | request | PermissionRequest |         |
      | idle    | TeammateIdle      |         |
      | done    | TaskCompleted     |         |
      | create  | WorktreeCreate    |         |
      | remove  | WorktreeRemove    |         |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@tools
      Status: partially available · Version: 1.0.0
      ⊖ Hook: ConfigChange · unsupported
      ⊖ Hook: PermissionRequest · unsupported
      ⊖ Hook: TeammateIdle · unsupported
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Install
      Info 1\u20135 of 20
      """
    When the user presses "PgDn" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ Hook: TaskCompleted · unsupported
      ⊖ Hook: WorktreeCreate · unsupported
      ⊖ Hook: WorktreeRemove · unsupported
      Skills · supported
      ⊘ unsupported hooks
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Install
      Info 6\u201310 of 20
      """
    When the user turns the wheel down over the plugin browser
    Then the list shows the range "Info 7\u201311 of 20"
    Then the plugin browser marks the row "Configuration: (x) Base  ( ) Local"
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ Hook: WorktreeCreate · unsupported
      ⊖ Hook: WorktreeRemove · unsupported
      Skills · supported
      ⊘ unsupported hooks
      word-001 word-002 word-003 word-004 word-005 word-006
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ [ ] Partial (omit unsupported components)
      Install
      Info 7\u201311 of 20
      """
    When the user presses "Up" in the plugin browser
    Then the list shows the range "Info 7\u201311 of 20"
    Then the plugin browser marks the row "Configuration: (x) Base  ( ) Local"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An unset option needs no consent to a partial install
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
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
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      Option: token (required, not set)
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Token (token) · required, unset
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options return to the browser
    Then the plugin browser shows these rows:
      """
      ‹ app {requires config}
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Configure options
      ❯ Info
      ✓ Installed app. 1 userConfig option not yet set (1 required) -- run /claude:plugin configure app@tools KEY=VALUE.
      Changes applied. Reload now ^R
      """
    When the user presses "Up" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Token (token) · required, unset
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "ready" in the plugin options
    When the user presses "Enter" in the plugin options
    Then the plugin options return to the browser
    Then the browser reports "✓ Configured app." and "❯ Configure options" with reload
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@tools [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      Option: token (required, set)
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  @mcp
  Scenario: New omissions after the offer stop an install without Partial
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
      ❯ Install
      """
    When the git repository "app" adds this .mcp.json to the plugin "app":
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@gits
      Status: partially available · Version: 1.0.0
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      ⊘ unsupported mcp
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      ⊘ app needs Partial.
      """
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ⊖ partially available
      Marketplace:  gits
      Version:      1.0.0
      Install shows what Partial will omit.
      Components: Skills · unsupported: MCP server: live
      ❯ Install
      Fetch
      Info
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  @mcp
  Scenario: A download that finds omissions asks for Partial
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" adds this .mcp.json to the plugin "ghp":
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · ghp
      ⊖ ghp@gits
      Status: partially available · Version: 1.0.0
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      ⊘ unsupported mcp
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      ⊘ ghp needs Partial.
      """
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins
    When the user presses "Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◉ partially installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Installed without its unsupported content; see Info.
      Components: Skills · unsupported: MCP server: live
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Fetch
      ❯ Info
      ✓ Installed ghp. Omitted: unsupported mcp.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed ghp. Omitted: unsupported mcp.
      Scope: [project]
      /claude:plugin install ghp@gits --scope project --partial
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | ghp@gits | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | ghp-skill |

  @mcp
  Scenario: Partial checked before the download does not cover what it finds
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" adds this .mcp.json to the plugin "ghp":
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Up Space End Enter" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    Then the plugin browser shows these rows:
      """
      ‹ Install · ghp
      ⊖ ghp@gits
      Status: partially available · Version: 1.0.0
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      ⊘ unsupported mcp
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      ❯ Install
      ⊘ Check what Partial omits, then install again.
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◉ partially installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Installed without its unsupported content; see Info.
      Components: Skills · unsupported: MCP server: live
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Fetch
      ❯ Info
      ✓ Installed ghp. Omitted: unsupported mcp.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | ghp@gits | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | ghp-skill |

  @mcp
  Scenario: The result names omissions that came after the consent
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" adds this .mcp.json to the plugin "ghp":
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Down Space End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · ghp
      ⊖ ghp@gits
      Status: partially available · Version: 1.0.0
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      ⊘ unsupported mcp
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      ❯ Install
      """
    When the git repository "ghp" adds this file "hooks/hooks.json" to the plugin "ghp":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◉ partially installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Installed without its unsupported content; see Info.
      Components: Skills · unsupported: MCP server: live
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Fetch
      ❯ Info
      ✓ Installed ghp. Omitted: unsupported hooks, unsupported mcp.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | ghp@gits | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | ghp-skill |
    Then the project scope stages no hooks and writes no mcp servers
