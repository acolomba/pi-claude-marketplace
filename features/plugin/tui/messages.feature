Feature: Plugin TUI messages

  The Messages tab keeps the result of every operation that the browser ran since Pi loaded the extension, newest first.
  The scenarios run real operations on local marketplaces in a real Pi terminal.

  Scenario: Messages says that there are none yet
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the tab strip names "Messages"
    Then the plugin browser has no search field
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    Then the plugin browser shows these hints:
      """

      ← → tabs · Esc close · ? help
      """

  Scenario: Messages lists results with their scope and command
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    When the user presses "End Enter Right Enter" in the plugin browser
    When the user presses "Escape Down Space" in the plugin browser
    Then the tab strip names "Messages (2)"
    When the user presses "Left Left Left" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Clear messages ^L
      """
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Disabled fmt.  [user]
      /claude:plugin disable fmt@extras --scope user
      ⊘ app stays installed: uninstall it from Local too.  [project]
      /claude:plugin uninstall app@tools --scope project
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Enter details
      ← → tabs · Esc close · ? help
      """

  Scenario: The scope of Messages narrows the list and not the count
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Down Space" in the plugin browser
    When the user presses "Left Left Left Ctrl+S" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the plugin browser shows these rows:
      """
      No messages in Project scope. Operation results appear here.
      Changes applied. Reload now ^R
      """
    When the user presses "Right Right Right Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    When the user presses "End Enter Right Enter" in the plugin browser
    When the user presses "Escape Left Left Left" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  (x) Project  ( ) User   Clear messages ^L
      """
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ app stays installed: uninstall it from Local too.  [project]
      /claude:plugin uninstall app@tools --scope project
      1\u20131 of 1   Changes applied. Reload now ^R
      """

  Scenario: A message opens the plugin it is about
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    When the user presses "End Enter Right Enter" in the plugin browser
    When the user presses "Escape Down Space" in the plugin browser
    When the user presses "Left Left Left Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      app stays installed: uninstall it from Local too.
      Scope: [project]
      /claude:plugin uninstall app@tools --scope project
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Enter select
      Esc back · ? help
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project (Local)
      Version:      1.0.0
      Components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Open plugin"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "⊘ app stays installed: uninstall it from Local too.  [project]"

  Scenario: Open plugin is gone when the catalog lost the plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    When the user presses "Escape Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed app.
      Scope: [project]
      /claude:plugin install app@tools --scope project
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the marketplace "tools" stops offering the plugin "app"
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    When the user presses "End Enter Right Enter" in the plugin browser
    When the user presses "Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Uninstalled app.
      Scope: [project]
      /claude:plugin uninstall app@tools --scope project --prune
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed app.
      Scope: [project]
      /claude:plugin install app@tools --scope project
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: Dismissing a message removes that one alone
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space Down Space Down Space" in the plugin browser
    When the user presses "Left Left Left" in the plugin browser
    Then the tab strip names "Messages (3)"
    When the user presses "Down Enter End Enter" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the plugin browser shows these rows:
      """
      ✓ Disabled lint.  [project]
      /claude:plugin disable lint@tools --scope project
      ❯ ✓ Disabled app.  [project]
      /claude:plugin disable app@tools --scope project
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Enter End Enter" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Disabled lint.  [project]
      /claude:plugin disable lint@tools --scope project
      1\u20131 of 1   Changes applied. Reload now ^R
      """

  Scenario: Messages keeps every result and counts more than a hundred as 100+
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    When the user presses "Space" 100 times in the plugin browser
    Then the tab strip names "Messages (100)"
    When the user presses "Space" 1 times in the plugin browser
    Then the tab strip names "Messages (100+)"
    When the user presses "Left Left Left End" in the plugin browser
    Then the plugin browser marks the row "✓ Disabled lib.  [project]"
    Then the list shows the range "87\u2013101 of 101   Changes applied. Reload now ^R"

  Scenario: Messages survive closing the browser and end with a reload
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the tab strip names "Messages (1)"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the tab strip names "Messages (1)"
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed app.  [project]
      /claude:plugin install app@tools --scope project
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    When the user reloads the closed browser's terminal
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the tab strip names "Messages"
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """

  Scenario: Clearing the messages asks first and starts on Cancel
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space Down Space Left Left Left" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Clear messages ^L
      """
    When the user presses "Ctrl+L" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Clear all messages?
      Delete all 2 messages of the history.
      Plugins, marketplaces and their configuration stay as they are.
      Cancel    Clear
      Changes applied. Reload now ^R
      """
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the plugin browser marks the row "✓ Disabled lib.  [project]"
    When the user presses "Ctrl+L Right" in the plugin browser
    Then the removal question highlights "Clear"
    When the user presses "Escape" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Disabled lib.  [project]
      /claude:plugin disable lib@tools --scope project
      ✓ Disabled app.  [project]
      /claude:plugin disable app@tools --scope project
      1\u20132 of 2   Changes applied. Reload now ^R
      """

  Scenario: Clear empties the history and leaves the plugins alone
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    When the user presses "Escape Left Left Ctrl+L" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Clear all messages?
      Delete the one message of the history.
      Plugins, marketplaces and their configuration stay as they are.
      Cancel    Clear
      Changes applied. Reload now ^R
      """
    When the user presses "Right Enter" in the plugin browser
    Then the tab strip names "Messages"
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      Changes applied. Reload now ^R
      """
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: An error stays until its page changes, a success until the next key
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    When the user presses "End Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project (Local)
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      ❯ Uninstall
      Info
      ⊘ app stays installed: uninstall it from Local too.
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project (Local)
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ⊘ app stays installed: uninstall it from Local too.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● fmt (installed)  @extras  [user]
      1\u20132 of 2
      """
    When the user presses "Down Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @tools  [project]
      ❯ ◍ fmt (disabled)  @extras  [user]
      ✓ Disabled fmt.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @tools  [project]
      ❯ ◍ fmt (disabled)  @extras  [user]
      1\u20132 of 2   Changes applied. Reload now ^R
      """

  Scenario: The result of a finished action disappears after ten seconds
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    Given the user has run "/claude:plugin install lib@extras --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Down Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ● fmt (installed)  @extras  [user]
      ❯ ◍ lib (disabled)  @extras  [user]
      ✓ Disabled lib.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the result of the browser disappears without input
    Then the plugin browser shows these rows:
      """
      ● fmt (installed)  @extras  [user]
      ❯ ◍ lib (disabled)  @extras  [user]
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the tab strip names "Messages (1)"

  Scenario: A change that a message led to stays on the page of the plugin
    Given the git repository "one" holds these plugins:
      | name | version | path |
      | one  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | one  | github      | one        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down Enter Escape Left Left Left Left Enter Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  gits
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter Enter" in the plugin browser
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
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When another process holds the state lock of the project scope
    When the user presses "Home Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      ⊘ Disable failed for app: lock held. See Messages.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      ❯ ● app (installed)  [project]
      ○ one (available)  [project]
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetched 1 plugin of gits.
      Scope: [project]
      /claude:plugin fetch @gits --scope project
      ❯ Open marketplace
      Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: A result that needs more than two rows names Messages first
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name                    | version | dependencies                                                       |
      | accessibility-linter    | 1.0.0   |                                                                    |
      | changelog-composer      | 1.0.0   |                                                                    |
      | dependency-visualizer   | 1.0.0   |                                                                    |
      | gone                    | 1.0.0   | release-notes-writer, schema-migration-helper, translation-checker |
      | incident-responder      | 1.0.0   |                                                                    |
      | release-notes-writer    | 1.0.0   |                                                                    |
      | schema-migration-helper | 1.0.0   |                                                                    |
      | telemetry-dashboard     | 1.0.0   |                                                                    |
      | translation-checker     | 1.0.0   |                                                                    |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install accessibility-linter@tools --scope user"
    Given the user has run "/claude:plugin install changelog-composer@tools --scope user"
    Given the user has run "/claude:plugin install dependency-visualizer@tools --scope user"
    Given the user has run "/claude:plugin install incident-responder@tools --scope user"
    Given the user has run "/claude:plugin install telemetry-dashboard@tools --scope user"
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name                    | version | dependencies                                                       |
      | accessibility-linter    | 2.0.0   |                                                                    |
      | changelog-composer      | 2.0.0   |                                                                    |
      | dependency-visualizer   | 2.0.0   |                                                                    |
      | gone                    | 2.0.0   | release-notes-writer, schema-migration-helper, translation-checker |
      | incident-responder      | 2.0.0   |                                                                    |
      | release-notes-writer    | 2.0.0   |                                                                    |
      | schema-migration-helper | 2.0.0   |                                                                    |
      | telemetry-dashboard     | 2.0.0   |                                                                    |
      | translation-checker     | 2.0.0   |                                                                    |
    Given the published plugin "dependency-visualizer" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "incident-responder" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "telemetry-dashboard" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Right Ctrl+A Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ See Messages. Updated 5 plugins. Needs Partial:
      dependency-visualizer, incident-responder, telemetry-d…
      Changes applied. Reload now ^R
      """
    When the user presses "End Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ See Messages. Pruned 3 unused dependencies:
      release-notes-writer@tools, schema-migration-helper@to…
      Changes applied. Reload now ^R
      """
    When the user resizes pi's terminal to 100 columns and 32 rows
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Pruned 3 unused dependencies: release-notes-writer@tools, schema-migration-helper@tools,
      translation-checker@tools
      release-notes-writer@tools [user]: removed.
      schema-migration-helper@tools [user]: removed.
      translation-checker@tools [user]: removed.
      Scope: [user]
      /claude:plugin prune --scope user
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 5 plugins. Needs Partial: dependency-visualizer, incident-responder,
      telemetry-dashboard.
      accessibility-linter@tools [user]: 1.0.0 → 2.0.0.
      changelog-composer@tools [user]: 1.0.0 → 2.0.0.
      dependency-visualizer@tools [user]: needs Partial (unsupported hooks).
      incident-responder@tools [user]: needs Partial (unsupported hooks).
      telemetry-dashboard@tools [user]: needs Partial (unsupported hooks).
      release-notes-writer@tools [user]: 1.0.0 → 2.0.0.
      schema-migration-helper@tools [user]: 1.0.0 → 2.0.0.
      translation-checker@tools [user]: 1.0.0 → 2.0.0.
      Scope: [project] [user]
      /claude:plugin update
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: The message of several plugins lists each one
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name | version |
      | lint | 1.0.0   |
      | web  | 1.0.0   |
    Given the marketplace "more" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    Given the user has run "/claude:plugin install lint@more --scope user"
    Given the user has run "/claude:plugin install web@more --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install kit@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 2.0.0   |
    Given the marketplace "more" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
      | web  | 2.0.0   |
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
      | kit  | 2.0.0   |
      | lib  | 2.0.0   |
    Given the published plugin "lint" of the marketplace "more" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "web" of the marketplace "more" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "kit" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user presses "Down Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ extras [user]
      Source:      {home}/marketplaces/extras
      Available:   1 plugin
      Installed:   fmt
      Autoupdate:  off
      Browse plugins (1)
      Update marketplace
      ❯ Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      ✓ Updated 1 plugin of extras.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left Ctrl+A Enter End Space Home Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ ⚠ Content left out: lint, web, app and 1 more. Updated 5 plugins.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ ⚠ Content left out: lint, web, app and 1 more. Updated 5 plugins.  [project] [user]
      /claude:plugin update --partial
      ✓ Updated 1 plugin of extras.  [user]
      /claude:plugin update @extras --scope user
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      ⚠ Content left out: lint, web, app and 1 more. Updated 5 plugins.
      lint@more [user]: 1.0.0 → 2.0.0. Content left out (unsupported hooks).
      web@more [user]: 1.0.0 → 2.0.0. Content left out (unsupported hooks).
      app@tools [project]: 1.0.0 → 2.0.0. Content left out (unsupported hooks).
      kit@tools [project]: 1.0.0 → 2.0.0. Content left out (unsupported hooks).
      lib@tools [project]: 1.0.0 → 2.0.0.
      Scope: [project] [user]
      /claude:plugin update --partial
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 1 plugin of extras.
      fmt@extras [user]: 1.0.0 → 2.0.0.
      Scope: [user]
      /claude:plugin update @extras --scope user
      ❯ Open marketplace
      Dismiss message
      Changes applied. Reload now ^R
      """
