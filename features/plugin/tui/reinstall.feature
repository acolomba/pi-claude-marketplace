Feature: Plugin TUI reinstall

  Reinstall repairs one installed plugin from its page and asks first about its saved data.
  Local plugins and git repositories in isolated Pi sessions stand in for published ones.

  Scenario: The form of a reinstall opens on Keep data and says what happens without it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | both | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install both@tools --scope project"
    Given the user has run "/claude:plugin install both@tools --scope project --local"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | both | 1.0.0   |
      | lib  | 2.0.0   |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user notes both scopes' declarations and staged files
    When the user presses "Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [x] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      """
    When the user presses "Escape Escape Down Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · both
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ [ ] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      """
    When the user presses "Escape Escape Down Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · lib
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      ⚠ Pi will omit unsupported components.
      Without it, the plugin's saved data is deleted.
      The offered version leaves parts out: unsupported hooks.
      ⊖ Hook: ConfigChange · unsupported
      Force reinstall
      """
    Then both scopes' declarations and staged files are unchanged

  Scenario Outline: Reinstall deletes or keeps the saved data as chosen
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the user has deleted the installed skills of "app@tools" in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      """
    When the user presses "<keys> Enter" in the plugin browser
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
      ❯ Reinstall
      Uninstall
      Info
      <result>
      Changes applied. Reload now ^R
      """
    Then the reinstall has <fate> the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then the staged skills directory of the project scope holds these files:
      | file               | text |
      | app-skill/         |      |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 1.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/app","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 1.0.0.\n |
    When the user presses "Escape Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ <result>  [project]
      <command>
      1\u20131 of 1   Changes applied. Reload now ^R
      """

    Examples:
      | keys      | fate    | result                        | command                                                        |
      | End       | deleted | ✓ Reinstalled app.            | /claude:plugin reinstall app@tools --scope project             |
      | Enter End | kept    | ✓ Reinstalled app. Data kept. | /claude:plugin reinstall app@tools --scope project --keep-data |

  Scenario: A reinstall that fails keeps the saved data
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter" in the plugin browser
    When the user notes both scopes' declarations and staged files
    When the user presses "End Enter" in the plugin browser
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
      ❯ Reinstall
      Uninstall
      Info
      ⊘ Reinstall failed for app: lock held. See Messages.
      """
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then both scopes' declarations and staged files are unchanged

  Scenario: Reinstall names both versions and what it left out
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 2.0.0   |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter" in the plugin browser
    When the user presses "Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ◉ partially installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed without its unsupported content; see Info.
      Components: Skills
      Disable plugin
      Update now
      ❯ Reinstall
      Uninstall
      Info
      ✓ Reinstalled lib: 1.0.0 → 2.0.0. Omitted: unsupported hooks. Data kept.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 2.0.0   | true    |

  Scenario: Reinstall asks again when the offered plugin loses another component
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [x] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      """
    When the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    When the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user notes both scopes' declarations and staged files
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [x] Keep data
      ⚠ Pi will omit unsupported components.
      Without it, the plugin's saved data is deleted.
      The offered version leaves parts out: unsupported hooks.
      ⊖ Hook: ConfigChange · unsupported
      Force reinstall
      ⊘ The offer changed. Check it again.
      """
    When the user presses "Escape" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When another process holds the state lock of the project scope
    When the user presses "Enter Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Reinstall failed for app: lock held. See Messages."
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    When the other process releases the state lock of the project scope
    When the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 3.0.0   |
    When the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
      | folder | CwdChanged   |         |
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Update available: 1.0.0 → 3.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [x] Keep data
      ⚠ Pi will omit unsupported components.
      Without it, the plugin's saved data is deleted.
      The offered version leaves parts out: unsupported hooks.
      ⊖ Hook: ConfigChange · unsupported
      ⊖ Hook: CwdChanged · unsupported
      Force reinstall
      ⊘ The offer changed. Check it again.
      """
    Then both scopes' declarations and staged files are unchanged
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    When the user presses "End Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 3.0.0   | true    |
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope

  Scenario: Reinstall needs no network
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the user has deleted the installed skills of "app@gits" in the project scope
    Given the git host answers 503 for the plugin "app"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter" in the plugin browser
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      ❯ Reinstall
      Uninstall
      Fetch
      Info
      ✓ Reinstalled app.
      Changes applied. Reload now ^R
      """
    Then the git host receives no request
    Then the staged skills directory of the project scope holds these files:
      | file | text |
      | app-skill/ | |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 1.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{project dir}/.pi/pi-claude-marketplace/plugin-clones/aac23a0f5f30-{app revision 1}","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/gits/app"}\n---\n\nVersion 1.0.0.\n |

  Scenario: Reinstall reports a saved data cleanup failure
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the saved data of "app@tools" in the project scope is read-only
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      """
    When the user presses "End Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then the browser reports "✓ Reinstalled app: 1.0.0 → 2.0.0. Saved data may remain." and "Version:      2.0.0" with reload
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reinstalled app: 1.0.0 → 2.0.0. Saved data may remain.
      Scope: [project]
      /claude:plugin reinstall app@tools --scope project
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: A bulk reinstall reports the plugin whose saved data may remain
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the saved data of "app@tools" in the project scope is read-only
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall plugins · tools
      Scope: Project (this repository)
      Configurations: (x) All  ( ) Local only
      ❯ [ ] Keep data
      Without it, the plugins' saved data is deleted.
      Reinstall skips partially supported plugins.
      Force reinstall omits unsupported components.
      Reinstall
      Force reinstall
      """
    When the user presses "Down Enter" in the plugin browser
    Then the reinstall has removed the data directory of "lib@tools" from the project scope
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reinstalled 2 plugins of tools.
      app@tools [project]: reinstalled.
      Saved data may remain
      lib@tools [project]: reinstalled.
      Scope: [project]
      /claude:plugin reinstall @tools --scope project
      ❯ Open marketplace
      Dismiss message
      Changes applied. Reload now ^R
      """

  @mcp
  Scenario: Reinstall keeps the action visible while the user pages through omissions
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".mcp.json" with this text:
      """
      {"mcpServers": {
        "ws01": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws02": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws03": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws04": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws05": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws06": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws07": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws08": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws09": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws10": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws11": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws12": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws13": {"type": "ws", "url": "ws://127.0.0.1:9/"},
        "ws14": {"type": "ws", "url": "ws://127.0.0.1:9/"}
      }}
      """
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user presses "Right Enter Down Down" in the plugin browser
    Then the plugin browser marks the row "Reinstall"
    When the user presses "Enter" in the plugin browser
    When the user presses "End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Update available: 1.0.0 → 2.0.0
      The offered version leaves parts out: unsupported mcp.
      ⊖ MCP server: ws01 · unsupported \u2014 ws
      ⊖ MCP server: ws02 · unsupported \u2014 ws
      ⊖ MCP server: ws03 · unsupported \u2014 ws
      ⊖ MCP server: ws04 · unsupported \u2014 ws
      ⊖ MCP server: ws05 · unsupported \u2014 ws
      ⊖ MCP server: ws06 · unsupported \u2014 ws
      ⊖ MCP server: ws07 · unsupported \u2014 ws
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      ⚠ Pi will omit unsupported components.
      Without it, the plugin's saved data is deleted.
      ❯ Force reinstall
      Info 1\u20139 of 16
      """
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "PgDn PgDn" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      ⊖ MCP server: ws09 · unsupported \u2014 ws
      ⊖ MCP server: ws10 · unsupported \u2014 ws
      ⊖ MCP server: ws11 · unsupported \u2014 ws
      ⊖ MCP server: ws12 · unsupported \u2014 ws
      ⊖ MCP server: ws13 · unsupported \u2014 ws
      ⊖ MCP server: ws14 · unsupported \u2014 ws
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      ⚠ Pi will omit unsupported components.
      Without it, the plugin's saved data is deleted.
      ❯ Force reinstall
      Info 12\u201317 of 17
      """
