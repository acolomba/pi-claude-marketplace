Feature: Plugin TUI plugin info

  Info tells a user what a plugin needs and what Pi leaves out before anything is installed.
  Local plugins, and catalog entries that were never fetched, stand in for published ones.

  @mcp
  Scenario: Info shows which components Pi leaves out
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
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ⊖ app (partially-available)  @tools  [project]
      1\u20131 of 1
      """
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
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ⊖ app@tools [project]
      Version: 1.0.0
      Status: partially available
      No description provided.
      Skills · supported
      ⊖ Hook: ConfigChange · unsupported
      ⊖ MCP server: live · unsupported \u2014 ws
      ⊘ unsupported mcp
      ⊘ unsupported hooks
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    When the user runs "/claude:plugin info app@tools"
    Then the result has these fields, apart from the registered server names:
      | kind                           | plugin-info                                                   |
      | marketplace details autoupdate | false                                                         |
      | marketplace name               | tools                                                         |
      | marketplace scope              | project                                                       |
      | needs reload                   | false                                                         |
      | plugin components hooks        | [{"kind":"lenient","event":"ConfigChange","supported":false}] |
      | plugin components mcp          | [{"name":"plugin:app:live","unsupportedFeature":"ws"}]        |
      | plugin components resolved     | true                                                          |
      | plugin components skills       | app-skill                                                     |
      | plugin id                      | app@tools                                                     |
      | plugin name                    | app                                                           |
      | plugin reasons                 | unsupported mcp, unsupported hooks                            |
      | plugin status                  | partially-available                                           |
      | plugin version                 | 1.0.0                                                         |
      | severity                       | info                                                          |

  Scenario: Info names the reasons of an unavailable plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" no longer holds the files of the plugin "lib"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ⊘ lib (unavailable)  [project]
      1\u20132 of 2
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ⊘ unavailable
      Marketplace:  tools
      Version:      1.0.0
      source missing
      ❯ Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ⊘ lib@tools [project]
      Version: 1.0.0
      Status: unavailable
      No description provided.
      ⊘ source missing
      Partial cannot override this unavailable result.
      """
    When the user presses "Escape Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    When the user runs "/claude:plugin info lib@tools"
    Then the result has these fields:
      | kind                           | plugin-info    |
      | marketplace details autoupdate | false          |
      | marketplace name               | tools          |
      | marketplace scope              | project        |
      | needs reload                   | false          |
      | plugin components resolved     | true           |
      | plugin id                      | lib@tools      |
      | plugin name                    | lib            |
      | plugin reasons                 | source missing |
      | plugin status                  | unavailable    |
      | plugin version                 | 1.0.0          |
      | severity                       | info           |

  Scenario: Info names the options that are not set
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
    Then the plugin browser shows these rows:
      """
      ❯ ⊖ app (partially-available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ⊖ partially available
      Marketplace:  tools
      Version:      1.0.0
      Install shows what Partial will omit.
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ⊖ app@tools [project]
      Version: 1.0.0
      Status: partially available
      No description provided.
      Skills · supported
      required option "token" has no default, so it is not set
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Info marks a companion extension that is not loaded
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the agent "helper" described as "Helps with the task." with this body:
      """
      Help with the task.
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ app@tools [project]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      Agents · supported
      {requires pi-subagents} Runtime requirement; installation can proceed.
      """
    When the user presses "Escape Up Enter" in the plugin browser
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
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  @mcp
  Scenario: Info names the variables that a server does not get
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".mcp.json" with this text:
      """
      {
        "mcpServers": {
          "api": {
            "type": "http",
            "url": "http://127.0.0.1:9/mcp",
            "headers": { "X-Key": "${ANTHROPIC_API_KEY}", "X-Token": "${PI_CM_UNSET_TOKEN}" }
          }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ app@tools [project]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      MCP servers · supported
      Requires mcp
      Runtime: MCP server: api · variables not set: PI_CM_UNSET_TOKEN
      Runtime: MCP server: api · credentials it never gets: ANTHROPIC_API_KEY
      """
    When the user presses "Escape Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      MCP servers · supported
      Runtime: MCP server: api · variables not set: PI_CM_UNSET_TOKEN
      Runtime: MCP server: api · credentials it never gets: ANTHROPIC_API_KEY
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    When the user runs "/claude:plugin info app@tools"
    Then the result has these fields, apart from the registered server names:
      | kind                           | plugin-info                                                                                                  |
      | marketplace details autoupdate | false                                                                                                        |
      | marketplace name               | tools                                                                                                        |
      | marketplace scope              | project                                                                                                      |
      | needs reload                   | false                                                                                                        |
      | plugin components mcp          | [{"name":"plugin:app:api","unsetVariables":["PI_CM_UNSET_TOKEN"],"withheldVariables":["ANTHROPIC_API_KEY"]}] |
      | plugin components resolved     | true                                                                                                         |
      | plugin components skills       | app-skill                                                                                                    |
      | plugin id                      | app@tools                                                                                                    |
      | plugin name                    | app                                                                                                          |
      | plugin reasons                 |                                                                                                              |
      | plugin requires                | [{"companion":"mcp","missing":false}]                                                                        |
      | plugin status                  | available                                                                                                    |
      | plugin version                 | 1.0.0                                                                                                        |
      | severity                       | info                                                                                                         |

  @builtin-only
  Scenario: Info names the state of an installed server (BLT-05)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".mcp.json" with this text:
      """
      {"mcpServers": {"api": {"type": "http", "url": "http://127.0.0.1:${PI_CM_UNSET_PORT}/mcp"}}}
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project", which did not fail
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@tools [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      MCP servers · supported
      Requires mcp
      Runtime: MCP server: api · not loaded
      Runtime: MCP server: api · variables not set: PI_CM_UNSET_PORT
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    When the user runs "/claude:plugin info app@tools"
    Then the result has these fields, apart from the registered server names:
      | kind                           | plugin-info                                                                              |
      | marketplace details autoupdate | false                                                                                    |
      | marketplace name               | tools                                                                                    |
      | marketplace scope              | project                                                                                  |
      | needs reload                   | false                                                                                    |
      | plugin components mcp          | [{"name":"plugin:app:api","unsetVariables":["PI_CM_UNSET_PORT"],"status":"not loaded"}] |
      | plugin components resolved     | true                                                                                     |
      | plugin components skills       | app-skill                                                                                |
      | plugin id                      | app@tools                                                                                |
      | plugin name                    | app                                                                                      |
      | plugin reasons                 |                                                                                          |
      | plugin requires                | [{"companion":"mcp","missing":false}]                                                    |
      | plugin scope                   | project                                                                                  |
      | plugin status                  | installed                                                                                |
      | plugin version                 | 1.0.0                                                                                    |
      | severity                       | info                                                                                     |

  @builtin-only
  Scenario: Disabling a plugin takes the state of its server out of Info (BLT-05)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".mcp.json" with this text:
      """
      {"mcpServers": {"web": {"type": "http", "url": "http://127.0.0.1:${PI_CM_UNSET_PORT}/mcp"}}}
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project", which did not fail
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@tools [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      MCP servers · supported
      Requires mcp
      Runtime: MCP server: web · not loaded
      Runtime: MCP server: web · variables not set: PI_CM_UNSET_PORT
      """
    When the user presses "Escape Home Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills, MCP servers
      ❯ Enable plugin
      Update now
      Uninstall
      Info
      ✓ Disabled app.
      Changes applied. Reload now ^R
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◍ app@tools [project]
      Version: 1.0.0
      Status: disabled
      No description provided.
      Skills · supported
      MCP servers · supported
      Requires mcp
      Runtime: MCP server: web · variables not set: PI_CM_UNSET_PORT
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    When the user runs "/claude:plugin info app@tools"
    Then the result has these fields, apart from the registered server names:
      | kind                           | plugin-info                                                       |
      | marketplace details autoupdate | false                                                             |
      | marketplace name               | tools                                                             |
      | marketplace scope              | project                                                           |
      | needs reload                   | false                                                             |
      | plugin components mcp          | [{"name":"plugin:app:web","unsetVariables":["PI_CM_UNSET_PORT"]}] |
      | plugin components resolved     | true                                                              |
      | plugin components skills       | app-skill                                                         |
      | plugin id                      | app@tools                                                         |
      | plugin name                    | app                                                               |
      | plugin reasons                 |                                                                   |
      | plugin requires                | [{"companion":"mcp","missing":false}]                             |
      | plugin scope                   | project                                                           |
      | plugin status                  | disabled                                                          |
      | plugin version                 | 1.0.0                                                             |
      | severity                       | info                                                              |

  Scenario: Info lists the declared dependencies
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lint, lib    |
      | lib  | 1.0.0   |              |
      | lint | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ○ lib (available)  @tools  [project]
      ○ lint (available)  @tools  [project]
      1\u20133 of 3
      """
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
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ app@tools [project]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      Dependencies: lib@tools, lint@tools
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Info of an installed plugin names the plugins that need it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | core | 1.0.0   |              |
      | far  | 1.0.0   | lib          |
      | lib  | 1.0.0   | core         |
      | old  | 1.0.0   | lib          |
      | top  | 1.0.0   | lib          |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install top@tools --scope project"
    Given the user has run "/claude:plugin install old@tools --scope project"
    Given the user has run "/claude:plugin disable old@tools --scope project"
    Given the user has run "/claude:plugin install far@tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Down Down Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● lib@tools [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      Dependencies: core@tools
      Required by: old@tools (disabled), top@tools
      """
    When the user presses "Escape Escape Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● lib@tools [user]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      Dependencies: core@tools
      Required by: far@tools
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Info says when nobody can tell which plugins need this one
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name  | version |
      | other | 1.0.0   |
    Given the marketplace "spare" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install other@spare --scope project"
    Given the manifest of the marketplace "spare" has become invalid
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● lib@tools [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      Required by: unknown. The dependencies of other@spare cannot be read.
      """
    When the user presses "Escape Home Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      ⊘ Disable failed for lib: unreadable. See Messages.
      """
    Then the installation record of the project scope holds these plugins:
      | id          | version | enabled |
      | lib@tools   | 1.0.0   | true    |
      | other@spare | 1.0.0   | true    |
    When the user presses "Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Disable failed for lib: unreadable.
      cannot read the dependencies of other@spare: its marketplace manifest is invalid
      Scope: [project]
      /claude:plugin disable lib@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      """

  Scenario: Info of a plugin that was not fetched says what is unknown
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "lib", "source": { "source": "github", "repo": "example/lib" } },
          {
            "name": "lint",
            "source": { "source": "github", "repo": "example/lint" },
            "dependencies": ["lib"]
          }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ◌ lib (remote)  @tools  [project]
      ◌ lint (remote)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ◌ remote
      Marketplace:  tools
      Version:      unknown
      ❯ Install
      Fetch
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◌ lib@tools [project]
      Version: unknown
      Status: remote
      No description provided.
      Compatibility unknown until the source is fetched.
      """
    When the user presses "Escape Escape Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◌ lint@tools [project]
      Version: unknown
      Status: remote
      No description provided.
      Dependencies: lib@tools
      Compatibility unknown until the source is fetched.
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request
    When the user quits pi after browsing
    When the user runs "/claude:plugin info lint@tools"
    Then the result has these fields:
      | kind                           | plugin-info |
      | marketplace details autoupdate | false       |
      | marketplace name               | tools       |
      | marketplace scope              | project     |
      | needs reload                   | false       |
      | plugin components resolved     | false       |
      | plugin dependencies            | lib@tools   |
      | plugin id                      | lint@tools  |
      | plugin name                    | lint        |
      | plugin reasons                 |             |
      | plugin status                  | remote      |
      | severity                       | info        |
