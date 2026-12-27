Feature: Plugin TUI update

  Update now moves one installed plugin to the version that its marketplace offers.
  Local plugins and git repositories in isolated Pi sessions stand in for published ones.

  Scenario: The form of an update opens on Update, or on Partial when it is needed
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
      | app  | 2.0.0   |
      | both | 1.0.0   |
      | lib  | 2.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file "commands/greet.md" with this text:
      """
      Say hello.
      """
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● upgradable
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      ❯ Update
      """
    When the user presses "Escape Escape Down Down Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · lib
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      Update
      """
    When the user presses "Escape Escape Up Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · both
      Installed and offered: 1.0.0
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      ❯ Update
      """

  Scenario: The form of an update opens without its source
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 2.0.0   |      |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | true   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the git host receives no request
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    Then the git host receives no request
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Installed: 1.0.0. The offered version is not known here.
      Scope: Project (this repository)
      Configuration: Base
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      ❯ Update
      """
    Then the git host receives no request
    When the user presses "Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@gits [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      """
    Then the git host receives no request

  Scenario: Info shows what an update brings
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
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ● partially upgradable
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Update introduces unsupported content; see Info.
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● lib@tools [project]
      Version: 1.0.0
      Status: partially upgradable
      No description provided.
      Skills · supported
      Update available: 1.0.0 → 2.0.0
      The current installation is supported. Updating introduces unsupported content:
      ⊖ Hook: ConfigChange · unsupported
      Skills · supported
      """
    When the user presses "Escape Home Down Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● lib@tools [project]
      Version: 1.0.0
      Status: partially upgradable
      No description provided.
      Skills · supported
      Update available: 1.0.0 → 2.0.0
      The current installation is supported. Updating introduces unsupported content:
      ⊖ Hook: ConfigChange · unsupported
      Skills · supported
      """

  Scenario: Info names what an update of the same version leaves out
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the git repository "app" adds this file "hooks/hooks.json" to the plugin "app":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the user has run "/claude:plugin fetch app@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Installed and offered: 1.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      Update
      """
    When the user presses "Space End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@gits [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      The offered version leaves out:
      ⊖ Hook: ConfigChange · unsupported
      """
    When the user presses "Escape End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◉ partially installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Installed without its unsupported content; see Info.
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Fetch
      Info
      ✓ Updated app. Omitted: unsupported hooks.
      Changes applied. Reload now ^R
      """

  @mcp
  Scenario: A description with the words of a lost part hides no lost part in Info
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "tools" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "⊖ MCP server: live · unsupported \u2014 ws" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the published plugin "app" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the published plugin "app" of the marketplace "tools" has the file ".mcp.json" with this text:
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@tools [project]
      Version: 1.0.0
      Status: installed
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      The offered version leaves out:
      ⊖ Hook: ConfigChange · unsupported
      ⊖ MCP server: live · unsupported \u2014 ws
      """
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Info announces no unsupported content for an update that changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the published plugin "app" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Space End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@tools [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      The offered version leaves out:
      ⊖ Hook: ConfigChange · unsupported
      """
    When the user presses "Escape End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ✓ app is already up to date.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Info of a current plugin names only what its installation does not name
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the published plugin "app" of the marketplace "tools" has the file ".lsp.json" with this text:
      """
      {"go": {"command": "gopls", "extensionToLanguage": {".go": "go"}}}
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project --partial"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◉ app@tools [project]
      Version: 1.0.0
      Status: partially installed
      No description provided.
      Skills · supported
      ⊘ unsupported hooks
      ⊘ lsp
      The offered version leaves out:
      ⊖ Hook: ConfigChange · unsupported
      """
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Info of an update calls an option without a value no missing part
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | opt  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install opt@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | opt  | 2.0.0   |
    Given the published plugin "opt" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "opt", "userConfig": { "key": { "type": "string", "title": "Key", "description": "The key.", "required": true } } }
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● opt@tools [project]
      Version: 1.0.0
      Status: partially upgradable
      No description provided.
      Skills · supported
      Update available: 1.0.0 → 2.0.0
      required option "key" has no default, so it is not set
      """
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Info names what an update of a plugin without a version leaves out
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "app", "source": "./plugins/app"}]}
      """
    Given the published plugin "app" of the marketplace "tools" has no plugin.json
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the published plugin "app" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      Update
      """
    When the user presses "Space End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@tools [project]
      Version: hash-3f59965541c8
      Status: installed
      No description provided.
      Skills · supported
      The current installation is supported. Updating introduces unsupported content:
      ⊖ Hook: ConfigChange · unsupported
      Skills · supported
      """
    When the user presses "Escape End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◉ partially installed
      Marketplace:  tools
      Scope:        project
      Version:      hash-21ab7af87769
      Installed without its unsupported content; see Info.
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ✓ Updated app. Omitted: unsupported hooks.
      Changes applied. Reload now ^R
      """

  Scenario: Update installs the newer version and says so
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ✓ Updated app: 1.0.0 → 2.0.0.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the staged skills directory of the project scope holds these files:
      | file               | text |
      | app-skill/         |      |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 2.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/app","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 2.0.0.\n |
    When the user notes both scopes' declarations and staged files
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ✓ app is already up to date.
      Changes applied. Reload now ^R
      """
    Then both scopes' declarations and staged files are unchanged

  Scenario: An update can bring new content under the same version
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Installed and offered: 1.0.0
      Scope: Project (this repository)
      Configuration: Base
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      ❯ Update
      """
    When the git repository "app" adds this file "skills/app-skill/SKILL.md" to the plugin "app":
      """
      ---
      name: app-skill
      description: The same version says more.
      ---

      New content.
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Fetch
      Info
      ✓ Updated app.
      Changes applied. Reload now ^R
      """
    Then the staged skills directory of the project scope holds these files:
      | file | text |
      | app-skill/ | |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: The same version says more.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{project dir}/.pi/pi-claude-marketplace/plugin-clones/aac23a0f5f30-{app revision 2}","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/gits/app"}\n---\n\nNew content. |

  Scenario: Update of a plugin that is up to date changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Installed and offered: 1.0.0
      Scope: Project (this repository)
      Configuration: Base
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      ❯ Update
      """
    When the user notes both scopes' declarations and staged files
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ✓ app is already up to date.
      """
    Then both scopes' declarations and staged files are unchanged

  Scenario: Info behind the form names what a refused update of the same version leaves out
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the git repository "app" adds this file "hooks/hooks.json" to the plugin "app":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the git host holds its answer for the plugin "app"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Updating app…"
    Then the git host is holding a request for "app"
    When the user presses "Escape" while the browser works and sees "‹ app"
    When the git host gives its answer for the plugin "app"
    Then the plugin browser waits until it says "⊘ app needs Partial. Info lists what it omits."
    When the user presses "End Enter" in the plugin browser
    Then the open page of the plugin browser gets the row "⊖ Hook: ConfigChange · unsupported"
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@gits [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      The offered version leaves out:
      ⊖ Hook: ConfigChange · unsupported
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | app@gits | 1.0.0   | true    |

  Scenario: An update that leaves parts out needs Partial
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
    When the user presses "Right Enter Down Enter" in the plugin browser
    When the user notes both scopes' declarations and staged files
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · lib
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      ❯ Update
      ⊘ lib needs Partial. Info lists what it omits.
      """
    Then both scopes' declarations and staged files are unchanged
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |

  Scenario: An update with Partial names what it leaves out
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
    When the user presses "Right Enter Down Enter" in the plugin browser
    When the user presses "Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ◉ partially installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed without its unsupported content; see Info.
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ✓ Updated lib: 1.0.0 → 2.0.0. Omitted: unsupported hooks.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 2.0.0   | true    |

  @mcp
  Scenario: An update asks again when it would leave out another part than its form showed
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 2.0.0   |      |
    Given the git repository "app" adds this file "hooks/hooks.json" to the plugin "app":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the user has run "/claude:plugin fetch app@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Space Down Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      [x] Partial (omit unsupported components)
      ❯ [x] Map model (Claude to Pi)
      Info
      Update
      """
    When the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 3.0.0   |      |
    When the git repository "app" adds this .mcp.json to the plugin "app":
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    When the user notes both scopes' declarations and staged files
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Update available: 1.0.0 → 3.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      [x] Map model (Claude to Pi)
      Info
      Update
      ⊘ The offer changed. Check it again.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◉ partially installed
      Marketplace:  gits
      Scope:        project
      Version:      3.0.0
      Installed without its unsupported content; see Info.
      Installed components: Skills · unsupported: MCP server: live
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Fetch
      Info
      ✓ Updated app: 1.0.0 → 3.0.0. Omitted: unsupported mcp.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | app@gits | 3.0.0   | true    |

  Scenario: An update asks again when it would leave out one more part than its form showed
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 2.0.0   |      |
    Given the git repository "app" adds this file "hooks/hooks.json" to the plugin "app":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the user has run "/claude:plugin fetch app@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Space Down Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      [x] Partial (omit unsupported components)
      ❯ [x] Map model (Claude to Pi)
      Info
      Update
      """
    When the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 3.0.0   |      |
    When the git repository "app" adds this file "hooks/hooks.json" to the plugin "app":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}], "CwdChanged": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    When the user notes both scopes' declarations and staged files
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Update available: 1.0.0 → 3.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      [x] Map model (Claude to Pi)
      Info
      Update
      ⊘ The offer changed. Check it again.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◉ partially installed
      Marketplace:  gits
      Scope:        project
      Version:      3.0.0
      Installed without its unsupported content; see Info.
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Fetch
      Info
      ✓ Updated app: 1.0.0 → 3.0.0. Omitted: unsupported hooks.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | app@gits | 3.0.0   | true    |

  Scenario: An update that leaves out less than its form showed goes on
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 2.0.0   |      |
    Given the git repository "app" adds this file "hooks/hooks.json" to the plugin "app":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the user has run "/claude:plugin fetch app@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Space Down Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      [x] Partial (omit unsupported components)
      ❯ [x] Map model (Claude to Pi)
      Info
      Update
      """
    When the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 3.0.0   |      |
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  gits
      Scope:        project
      Version:      3.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Fetch
      Info
      ✓ Updated app: 1.0.0 → 3.0.0.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | app@gits | 3.0.0   | true    |

  Scenario: An update whose offer nobody could read asks before it leaves something out
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 2.0.0   |      |
    Given the git repository "app" adds this file "hooks/hooks.json" to the plugin "app":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | true   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Installed: 1.0.0. The offered version is not known here.
      Scope: Project (this repository)
      Configuration: Base
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      ❯ Update
      """
    When the user notes both scopes' declarations and staged files
    When the user presses "Home Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · app
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      Update
      ⊘ The offer changed. Check it again.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◉ partially installed
      Marketplace:  gits
      Scope:        project
      Version:      2.0.0
      Installed without its unsupported content; see Info.
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ✓ Updated app: 1.0.0 → 2.0.0. Omitted: unsupported hooks.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | app@gits | 2.0.0   | true    |

  Scenario: A disabled plugin records no loss that its form did not show
    Given the git repository "lib" holds these plugins:
      | name | version | path |
      | lib  | 1.0.0   |      |
    Given the git repository "lib" adds this file "hooks/hooks.json" to the plugin "lib":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | lib  | github      | lib        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install lib@gits --scope project --partial"
    Given the user has run "/claude:plugin disable lib@gits --scope project"
    Given the git repository "lib" holds these plugins:
      | name | version | path |
      | lib  | 2.0.0   |      |
    Given the git repository "lib" adds this file "hooks/hooks.json" to the plugin "lib":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the user has run "/claude:plugin fetch lib@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · lib
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      Update
      """
    When the git repository "lib" holds these plugins:
      | name | version | path |
      | lib  | 3.0.0   |      |
    When the git repository "lib" adds this file "hooks/hooks.json" to the plugin "lib":
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}], "CwdChanged": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    When the user notes both scopes' declarations and staged files
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · lib
      Update available: 1.0.0 → 3.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      Update
      ⊘ The offer changed. Check it again.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ◍ disabled
      Marketplace:  gits
      Scope:        project
      Version:      3.0.0
      Installed components: Skills
      Enable plugin
      ❯ Update now
      Uninstall
      Fetch
      Info
      ✓ lib is disabled: version 3.0.0 recorded, nothing installed.
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | lib@gits | 3.0.0   | false   |

  Scenario: Info of an update claims nothing about the installation of a disabled plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project --partial"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◍ app@tools [project]
      Version: 1.0.0
      Status: disabled
      No description provided.
      Skills · supported
      Update available: 1.0.0 → 2.0.0
      The offered version leaves out:
      ⊖ Hook: ConfigChange · unsupported
      """
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Update of a disabled plugin records the version and installs nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | off  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install off@tools --scope project"
    Given the user has run "/claude:plugin disable off@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | off  | 2.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · off
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Info
      ❯ Update
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ off
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      Enable plugin
      ❯ Update now
      Uninstall
      Info
      ✓ off is disabled: version 2.0.0 recorded, nothing installed.
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | off@tools | 2.0.0   | false   |
    Then the staged skills directory of the project scope holds these files:
      | file | text |

  Scenario: An update that another plugin holds back says which one
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | top  | 1.0.0   | app@^1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install top@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 2.0.0   |              |
      | top  | 1.0.0   | app@^1.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    When the user notes both scopes' declarations and staged files
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● upgradable
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ⊘ app stays at 1.0.0: version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "top@tools".
      """
    Then both scopes' declarations and staged files are unchanged

  Scenario: An update after the marketplace is gone names the plugin and the reason
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    When the user has run "/claude:plugin marketplace remove tools --scope project"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      ⊘ Update failed for app: marketplace not added.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An update while another Pi works changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    When the user notes both scopes' declarations and staged files
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● upgradable
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ⊘ Update failed for app: lock held. See Messages.
      """
    Then both scopes' declarations and staged files are unchanged

  Scenario: An update that stopped halfway says how to repair it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the published plugin "app" of the marketplace "tools" adds the skill "extra" over a file in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● upgradable
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ⊘ Update failed for app: rollback partial. See Messages.
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Update failed for app: rollback partial.
      Plugin "app" failed during physical replace. Run /claude:plugin reinstall app@tools --keep-data to repair it.
      ENOTDIR: not a directory, rename 'app-extra' -> 'app-extra'
      [skills] (rollback failed)
      ENOTDIR: not a directory, rename 'app-extra' -> 'app-extra'
      Scope: [project]
      /claude:plugin update app@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the user removes the file at the place of the skill "extra" of "app" in the project scope
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated app: 1.0.0 → 2.0.0.  [project]
      /claude:plugin update app@tools --scope project
      ⊘ Update failed for app: rollback partial.  [project]
      /claude:plugin update app@tools --scope project
      ✓ Updated app: 1.0.0 → 2.0.0.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-extra |
      | skill | app-skill |
