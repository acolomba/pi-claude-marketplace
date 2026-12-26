Feature: Plugin TUI install partial

  A plugin can hold parts that Pi leaves out. Its form names them, and only Partial lets Install go on.
  Local plugins with an unsupported hook and server stand in for published ones.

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
      [ ] Map model (Claude to Pi)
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
      [ ] Map model (Claude to Pi)
      ❯ Install
      ⊘ app needs Partial.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Up Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◉ partially installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed without its unsupported content; see Info.
      Installed components: Skills · unsupported: MCP server: live
      Disable plugin
      Uninstall
      ❯ Info
      ✓ Installed app. Omitted: unsupported hooks, unsupported mcp.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Right Right Right Enter" in the plugin browser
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
      [ ] Map model (Claude to Pi)
      ❯ Install
      ⊘ app needs Partial.
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 0 times during confirmation
