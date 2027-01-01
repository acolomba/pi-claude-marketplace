Feature: Plugin TUI bulk

  One command changes every installed plugin of a scope, of both scopes or of a marketplace. Its result leaves out no
  plugin that stayed as it was, and its message has the reason for each. Local plugins and a loopback https git host
  stand in for published ones.

  Scenario: Installed has its actions once a plugin is installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Ctrl+A" in the plugin browser, which changes nothing
    When the user presses "Left Enter Enter Enter" in the plugin browser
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
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Actions ^A
      """
    When the user presses "Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      Changes applied. Reload now ^R
      """

  Scenario: Update plugins takes both scopes and names what it leaves out
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
      | off  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "more" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install off@tools --scope project"
    Given the user has run "/claude:plugin disable off@tools --scope project"
    Given the user has run "/claude:plugin install tool@more --scope user"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
      | lib  | 2.0.0   |
      | off  | 2.0.0   |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "more" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update plugins
      Scope: (x) All  ( ) Project  ( ) User
      Configurations: (x) All  ( ) Local only
      Update skips partially supported plugins.
      Force update omits unsupported components.
      ❯ Update
      Force update
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ Updated 2 plugins. Needs Force: lib. Disabled, not installed: off.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
      | off@tools | 2.0.0   | false   |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | tool@more | 2.0.0   | true    |
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 2 plugins. Needs Force: lib. Disabled, not installed: off.
      tool@more [user]: 1.0.0 → 2.0.0.
      app@tools [project]: 1.0.0 → 2.0.0.
      lib@tools [project]: needs Force (unsupported hooks).
      off@tools [project]: disabled. The offered version is recorded, nothing installed.
      Scope: [project] [user]
      /claude:plugin update
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: Update plugins of a marketplace opens on Configurations
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "more" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install tool@more --scope user"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lib@tools --scope user"
    Given the marketplace "more" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
      | lib  | 2.0.0   |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update plugins · tools
      Scope: User (all projects)
      ❯ Configurations: (x) All  ( ) Local only
      Update skips partially supported plugins.
      Force update omits unsupported components.
      Update
      Force update
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  off
      Browse plugins (2)
      Update marketplace
      ❯ Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      ✓ ⚠ Content left out: lib. Updated 2 plugins of tools.
      Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
      | lib@tools | 2.0.0   | true    |
      | tool@more | 1.0.0   | true    |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update plugins · tools
      Scope: User (all projects)
      ❯ Configurations: (x) All  ( ) Local only
      Update skips partially supported plugins.
      Force update omits unsupported components.
      Update
      Force update
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      ⚠ Content left out: lib. Updated 2 plugins of tools.
      app@tools [user]: 1.0.0 → 2.0.0.
      lib@tools [user]: 1.0.0 → 2.0.0. Content left out (unsupported hooks).
      Scope: [user]
      /claude:plugin update @tools --scope user --partial
      ❯ Open marketplace
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Update plugins can take only the plugins of Local
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | both | 1.0.0   |
      | loc  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install both@tools --scope project"
    Given the user has run "/claude:plugin install both@tools --scope project --local"
    Given the user has run "/claude:plugin install loc@tools --scope project --local"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
      | both | 2.0.0   |
      | loc  | 2.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter Up Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update plugins
      Scope: (x) All  ( ) Project  ( ) User
      ❯ Configurations: ( ) All  (x) Local only
      Update skips partially supported plugins.
      Force update omits unsupported components.
      Update
      Force update
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ Updated 2 plugins.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | both@tools | 2.0.0   | true    |
      | loc@tools  | 2.0.0   | true    |
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 2 plugins.
      both@tools [project]: 1.0.0 → 2.0.0.
      loc@tools [project]: 1.0.0 → 2.0.0.
      Scope: [project] [user]
      /claude:plugin update --local
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Update plugins with nothing to do changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the config and installation record bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ Already up to date.
      """
    When the user presses "Enter Home Right End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ Nothing to update: no plugins are installed in Project scope.
      """
    When the user presses "Enter Up Space Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ Nothing to update: no plugins are declared in Local of either scope.
      """
    When the user presses "Escape Right Enter Down Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   app
      Autoupdate:  off
      Browse plugins (1)
      Update marketplace
      ❯ Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      ✓ The plugins of tools are already up to date.
      """
    Then the config and installation record bytes of the user scope are unchanged
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An update of several plugins says how far it is
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the git host holds its answer for the plugin "ghp"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Updating ghp@gits: 1 of 2 done"
    Then the git host is holding a request for "ghp"
    When the user presses "Ctrl+X" while the browser works and sees "Updating ghp@gits: 1 of 2 done"
    Then the browser says "Updating ghp@gits: 1 of 2 done" above its hints
    When the git host gives its answer for the plugin "ghp"
    Then the plugin browser waits until it says "✓ Updated 2 plugins."
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Fetch plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ Updated 2 plugins.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | app@gits | 2.0.0   | true    |
      | ghp@gits | 2.0.0   | true    |

  Scenario: The result of a bulk update names each plugin by its cause
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | lib  | 1.0.0   |              |
      | off  | 1.0.0   |              |
      | dep  | 1.0.0   |              |
      | top  | 1.0.0   | dep@^1.0.0   |
      | gone | 1.0.0   |              |
      | bad  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install off@tools --scope project"
    Given the user has run "/claude:plugin disable off@tools --scope project"
    Given the user has run "/claude:plugin install top@tools --scope project"
    Given the user has run "/claude:plugin install gone@tools --scope project"
    Given the user has run "/claude:plugin install bad@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 2.0.0   |              |
      | lib  | 2.0.0   |              |
      | off  | 2.0.0   |              |
      | dep  | 2.0.0   |              |
      | top  | 1.0.0   | dep@^1.0.0   |
      | bad  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" no longer holds the files of the plugin "bad"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ⊘ Updated 1 plugin. Needs Force: lib. Disabled, not installed: off. No longer offered: gone. Held: dep. Failed: bad.
      See Messages.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 1 plugin. Needs Force: lib. Disabled, not installed: off. No longer offered: gone. Held: dep. Failed:
      bad.
      app@tools [project]: 1.0.0 → 2.0.0.
      lib@tools [project]: needs Force (unsupported hooks).
      off@tools [project]: disabled. The offered version is recorded, nothing installed.
      dep@tools [project]: stays at 1.0.0.
      version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "top@tools"
      gone@tools [project]: not offered any more.
      bad@tools [project]: source missing.
      Scope: [project] [user]
      /claude:plugin update
      ❯ Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 2.0.0   | true    |
      | bad@tools  | 1.0.0   | true    |
      | dep@tools  | 1.0.0   | true    |
      | gone@tools | 1.0.0   | true    |
      | lib@tools  | 1.0.0   | true    |
      | off@tools  | 2.0.0   | false   |
      | top@tools  | 1.0.0   | true    |

  Scenario: A bulk update that stops names what it did not start
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | one  | 1.0.0   |
      | two  | 1.0.0   |
    Given the marketplace "gits" is added to the user scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name  | version |
      | three | 1.0.0   |
    Given the marketplace "more" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install one@gits --scope user"
    Given the user has run "/claude:plugin install two@gits --scope user"
    Given the user has run "/claude:plugin install three@more --scope user"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the marketplace "more" offers these plugins:
      | name  | version |
      | three | 2.0.0   |
    Given the git host answers 404 for the marketplace "gits"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the user scope are remembered
    When the user presses "Right Ctrl+A Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Reinstall plugins
      Prune unused dependencies
      ⊘ Updated 1 plugin. Failed: gits. Not started: one, two, three. See Messages.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the files of the user scope are unchanged
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 1 plugin. Failed: gits. Not started: one, two, three.
      gits [user]: network error.
      404 on https://{git host}/acme/gits.git
      git ls-remote failed: repository-not-found, exit code 128
      git printed: fatal: repository 'https://{git host}/acme/gits.git/' not found
      app@tools [project]: 1.0.0 → 2.0.0.
      one@gits [user]: not started.
      two@gits [user]: not started.
      three@more [user]: not started.
      Scope: [project] [user]
      /claude:plugin update
      ❯ Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry asks before reinstalling the remaining plugins
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin install kit@tools --scope project --local"
    Given the user has run "/claude:plugin install lib@tools --scope project --local"
    Given the marketplace "tools" no longer holds the files of the plugin "kit"
    Given the marketplace "tools" no longer holds the files of the plugin "lib"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Down Enter Up Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall plugins
      Scope: (x) All  ( ) Project  ( ) User
      ❯ Configurations: ( ) All  (x) Local only
      [ ] Keep data
      Without it, the plugins' saved data is deleted.
      Reinstall skips partially supported plugins.
      Force reinstall omits unsupported components.
      Reinstall
      Force reinstall
      """
    When the user presses "Home Right End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      ❯ Reinstall plugins
      Prune unused dependencies
      ⊘ Reinstalled 1 plugin. Failed: kit, lib. See Messages.
      Changes applied. Reload now ^R
      """
    When the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | lib  | 1.0.0   |
    When the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    When the plugin "kit@tools" has written the file "notes.txt" with the text "Notes of kit" to its data directory in the project scope
    When the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the project scope
    When the user presses "Escape Left Left Left Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall plugins
      /claude:plugin reinstall kit@tools --scope project --local
      /claude:plugin reinstall lib@tools --scope project --local
      ❯ [ ] Keep data
      Without it, the plugins' saved data is deleted.
      Reinstall
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    When the user has run "/claude:plugin disable kit@tools --scope project --local"
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · lib
      Scope: Project (this repository)
      Configuration: Local
      ❯ [ ] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then the reinstall has kept the file "notes.txt" with the text "Notes of kit" of "kit@tools" in the project scope
    Then the reinstall has kept the file "notes.txt" with the text "Notes of lib" of "lib@tools" in the project scope
    When the user presses "Enter Enter End Enter" in the plugin browser
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then the reinstall has kept the file "notes.txt" with the text "Notes of kit" of "kit@tools" in the project scope
    Then the reinstall has removed the data directory of "lib@tools" from the project scope
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Reinstall plugins opens on Keep data and keeps what the user wants to keep
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "more" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@more --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "tool@more" has written the file "notes.txt" with the text "Notes of tool" to its data directory in the user scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall plugins
      Scope: (x) All  ( ) Project  ( ) User
      Configurations: (x) All  ( ) Local only
      ❯ [ ] Keep data
      Without it, the plugins' saved data is deleted.
      Reinstall skips partially supported plugins.
      Force reinstall omits unsupported components.
      Reinstall
      Force reinstall
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall plugins
      Scope: (x) All  ( ) Project  ( ) User
      Configurations: (x) All  ( ) Local only
      ❯ [x] Keep data
      Without it, the plugins' saved data is deleted.
      Reinstall skips partially supported plugins.
      Force reinstall omits unsupported components.
      Reinstall
      Force reinstall
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      ❯ Reinstall plugins
      Prune unused dependencies
      ✓ Reinstalled 2 plugins. Data kept.
      Changes applied. Reload now ^R
      """
    Then the reinstall has kept the file "notes.txt" with the text "Notes of tool" of "tool@more" in the user scope
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reinstalled 2 plugins. Data kept.
      tool@more [user]: reinstalled.
      app@tools [project]: reinstalled.
      Scope: [project] [user]
      /claude:plugin reinstall --keep-data
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Reinstall plugins of a marketplace touches no other marketplace
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install fmt@extras --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the plugin "fmt@extras" has written the file "notes.txt" with the text "Notes of fmt" to its data directory in the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter Down Down Down Enter" in the plugin browser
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
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  off
      Browse plugins (2)
      Update marketplace
      Update plugins
      ❯ Reinstall plugins
      Enable autoupdate
      Remove marketplace
      ✓ Reinstalled 2 plugins of tools.
      Changes applied. Reload now ^R
      """
    Then the reinstall has removed the data directory of "app@tools" from the project scope
    Then the reinstall has removed the data directory of "lib@tools" from the project scope
    Then the reinstall has kept the file "notes.txt" with the text "Notes of fmt" of "fmt@extras" in the project scope
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reinstalled 2 plugins of tools.
      app@tools [project]: reinstalled.
      lib@tools [project]: reinstalled.
      Scope: [project]
      /claude:plugin reinstall @tools --scope project
      ❯ Open marketplace
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Reinstall plugins leaves disabled plugins alone and names them
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "more" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
      | off  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@more --scope user"
    Given the user has run "/claude:plugin disable tool@more --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install off@tools --scope project"
    Given the user has run "/claude:plugin disable off@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 2.0.0   |
      | off  | 1.0.0   |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Down Enter Home Right End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      ❯ Reinstall plugins
      Prune unused dependencies
      ✓ ⚠ Content left out: lib. Reinstalled 2 plugins. Disabled, not reinstalled: off.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 2.0.0   | true    |
      | off@tools | 1.0.0   | false   |
    When the files of the user scope are remembered
    When the user presses "Enter Home Right Right End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      ❯ Reinstall plugins
      Prune unused dependencies
      ✓ Every installed plugin of User scope is disabled: nothing reinstalled.
      Changes applied. Reload now ^R
      """
    Then the files of the user scope are unchanged
    When the user presses "Escape Left Left Left Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      ⚠ Content left out: lib. Reinstalled 2 plugins. Disabled, not reinstalled: off.
      app@tools [project]: reinstalled.
      lib@tools [project]: 1.0.0 → 2.0.0. Content left out (unsupported hooks).
      off@tools [project]: disabled. Nothing reinstalled.
      Scope: [project]
      /claude:plugin reinstall --scope project
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An error that ends an update names the plugins that moved
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the git repository "lib" holds these plugins:
      | name | version | path |
      | lib  | 1.0.0   |      |
    Given the marketplace "vendor" is published as a dir source
    Given the marketplace "vendor" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | lib  | github      | lib        | false  |
    Given the marketplace "vendor" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@vendor --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL" set to "https://example.invalid/a=b"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Fetch plugins
      Reinstall plugins
      Prune unused dependencies
      ⊘ Command failed unexpectedly. Already updated: app@tools. Reload Pi to use what changed. See Messages.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 2.0.0   | true    |
      | lib@vendor | 1.0.0   | true    |
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An error that ends a reinstall asks for a reload
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the git repository "lib" holds these plugins:
      | name | version | path |
      | lib  | 1.0.0   |      |
    Given the marketplace "vendor" is published as a dir source
    Given the marketplace "vendor" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | lib  | github      | lib        | false  |
    Given the marketplace "vendor" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@vendor --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL" set to "https://example.invalid/a=b"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Down Down Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Fetch plugins
      ❯ Reinstall plugins
      Prune unused dependencies
      ⊘ Command failed unexpectedly. Some plugins may be reinstalled already. Reload Pi to use them. See Messages.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 2.0.0   | true    |
      | lib@vendor | 1.0.0   | true    |
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An option without a value is no content that a reinstall left out
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | opt  | 1.0.0   |
    Given the published plugin "opt" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "opt", "userConfig": { "key": { "type": "string", "title": "Key", "description": "The key.", "required": true } } }
      """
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
    When the user presses "Right Ctrl+A Down Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      ❯ Reinstall plugins
      Prune unused dependencies
      ✓ Reinstalled 1 plugin.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reinstalled 1 plugin.
      opt@tools [project]: 1.0.0 → 2.0.0.
      Scope: [project] [user]
      /claude:plugin reinstall
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Reinstall skips partially supported plugins until the user chooses Force reinstall
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 2.0.0   |
      | app  | 2.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Down Enter Space Down Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 2.0.0   | true    |
    When the user presses "Enter Space End Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
      | lib@tools | 2.0.0   | true    |
