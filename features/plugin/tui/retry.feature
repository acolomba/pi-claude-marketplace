Feature: Plugin TUI retry

  A message of a failed or canceled operation offers Retry while a new attempt can still change something.
  A loopback https git host serves the plugin repositories and refuses some of them. A process of the test holds the
  state lock where another Pi would hold it.

  Scenario: Autoupdate Retry keeps a scope that never started
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A Down Enter Down Down" in the plugin browser
    Then the browser reports "❯ Enable autoupdate (2)" and "Scope: (x) All" without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Enable autoupdate failed in Project scope" and "Not started: User scope." without reload
    When the user presses "Escape Escape Right Enter" in the plugin browser
    Then the browser reports "Retry checks all declarations in both scopes." and "❯ Retry" without reload
    When the user presses "Enter" in the plugin browser
    Then the tab strip names "Messages (2)"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Retry checks all declarations in both scopes." and "❯ Retry" without reload
    When the other process releases the state lock of the project scope
    When the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    When the config bytes of the project scope are remembered
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right Enter" in the plugin browser
    Then the browser reports "Retry checks all declarations in User scope." and "❯ Retry" without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "❯ ✓ Enabled autoupdate in User scope.  [user]" and "/claude:plugin marketplace autoupdate --scope user" without reload
    Then the config bytes of the project scope are unchanged
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |

  Scenario: Retry fetches the plugin that could not be fetched
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host answers 404 for the plugin "ghp"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 160 columns wide
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      Install
      ❯ Fetch
      Info
      ⊘ Fetch failed for ghp: source missing. See Messages.
      """
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetch failed for ghp: source missing.
      404 on https://{git host}/acme/ghp.git
      git clone --depth failed: repository-not-found, exit code 128
      git printed: Cloning into 'mirror-66356916cc08'...; fatal: repository 'https://{git host}/acme/ghp.git/' not found
      fetched https://{git host}/acme/ghp.git
      Scope: [project]
      /claude:plugin fetch ghp@gits --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the git host serves the plugin "ghp" again
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Fetched ghp.  [project]
      /claude:plugin fetch ghp@gits --scope project
      ⊘ Fetch failed for ghp: source missing.  [project]
      /claude:plugin fetch ghp@gits --scope project
      ✓ Fetched ghp.
      1\u20132 of 2
      """
    When the user presses "Down Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry repeats the fetch of a marketplace
    Given the git repository "one" holds these plugins:
      | name | version | path |
      | one  | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name | version | path |
      | two  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | one  | github      | one        | false  |
      | two  | github      | two        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host answers 404 for the plugin "one"
    Given the git host answers 404 for the plugin "two"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (2)
      Update marketplace
      ❯ Fetch plugins
      Enable autoupdate
      Remove marketplace
      ⊘ Fetch failed for gits: source missing. See Messages.
      """
    When the user presses "Escape Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetch failed for gits: source missing.
      one@gits: source missing.
      two@gits: source missing.
      Scope: [project]
      /claude:plugin fetch @gits --scope project
      ❯ Open marketplace
      Retry
      Dismiss message
      """
    When the git host serves the plugin "one" again
    When the git host serves the plugin "two" again
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Fetched 2 plugins of gits.  [project]
      /claude:plugin fetch @gits --scope project
      ⊘ Fetch failed for gits: source missing.  [project]
      /claude:plugin fetch @gits --scope project
      ✓ Fetched 2 plugins of gits.
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Open marketplace
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A failed download installs nothing
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host answers 404 for the plugin "ghp"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 160 columns wide
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      ❯ Install
      Fetch
      Info
      ⊘ Install failed for ghp: source missing. See Messages.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Install failed for ghp: source missing.
      404 on https://{git host}/acme/ghp.git
      git clone --depth failed: repository-not-found, exit code 128
      git printed: Cloning into 'mirror-66356916cc08'...; fatal: repository 'https://{git host}/acme/ghp.git/' not found
      fetched https://{git host}/acme/ghp.git
      Scope: [project]
      /claude:plugin install ghp@gits --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the git host serves the plugin "ghp" again
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed ghp.  [project]
      /claude:plugin install ghp@gits --scope project
      ⊘ Install failed for ghp: source missing.  [project]
      /claude:plugin install ghp@gits --scope project
      ✓ Installed ghp.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | ghp@gits | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | ghp-skill |

  Scenario: Retry installs in the scope and configuration of the first attempt
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Home Down Right End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: ( ) Base  (x) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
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
      ⊘ Install failed for app: lock held. See Messages.
      """
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Install failed for app: lock held.
      Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.
      Lock file is already being held
      Scope: [user]
      /claude:plugin install app@tools --scope user --local
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the other process releases the state lock of the user scope
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed app.  [user]
      /claude:plugin install app@tools --scope user --local
      ⊘ Install failed for app: lock held.  [user]
      /claude:plugin install app@tools --scope user --local
      ✓ Installed app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Down Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.local.json" file of the user scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.json" file of the user scope declares no plugins
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: A failure that was settled offers no Retry
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ⊘ Disable failed for app: lock held. See Messages.
      1\u20131 of 1
      """
    When the other process releases the state lock of the project scope
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ✓ Disabled app.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Right Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Disable failed for app: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin disable app@tools --scope project
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    When another process holds the state lock of the project scope
    When the user presses "Escape Left Left Space Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Enable failed for app: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin enable app@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the other process releases the state lock of the project scope
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id | name | status | reasons | scope | version |
      | tools | project | app@tools | app | installed | | project | 1.0.0 |
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Enable failed for app: lock held.  [project]
      /claude:plugin enable app@tools --scope project
      ✓ Disabled app.  [project]
      /claude:plugin disable app@tools --scope project
      ⊘ Disable failed for app: lock held.  [project]
      /claude:plugin disable app@tools --scope project
      ✓ Nothing left to retry.
      1\u20133 of 3   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry of a removal asks again
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter Right Enter" in the plugin browser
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
      ❯ Uninstall
      Info
      ⊘ Uninstall failed for app: lock held. See Messages.
      """
    When the user presses "Escape Right Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the other process releases the state lock of the project scope
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Uninstall failed for app: lock held.  [project]
      /claude:plugin uninstall app@tools --scope project --prune
      1\u20131 of 1
      """
    When the user presses "Enter Down Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Uninstall"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Uninstalled app.  [project]
      /claude:plugin uninstall app@tools --scope project --prune
      ⊘ Uninstall failed for app: lock held.  [project]
      /claude:plugin uninstall app@tools --scope project --prune
      ✓ Uninstalled app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins

  Scenario: Retry of a removal keeps the choices and names what goes now
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name  | version | dependencies |
      | app   | 1.0.0   | lib          |
      | lib   | 1.0.0   |              |
      | other | 1.0.0   | lib          |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install other@tools --scope project"
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Keep saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    When the user presses "Right Enter" in the plugin browser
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
      ❯ Uninstall
      Info
      ⊘ Uninstall failed for app: lock held. See Messages.
      """
    When the other process releases the state lock of the project scope
    When the user has run "/claude:plugin uninstall other@tools --scope project"
    When the user presses "Escape Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Uninstall failed for app: lock held.  [project]
      /claude:plugin uninstall app@tools --scope project --keep-data --prune
      1\u20131 of 1
      """
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Keep saved plugin data, also of the unused dependencies.
      Will uninstall:
      app@tools
      lib@tools (unused dependency)
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the installation record of the project scope holds no plugins
    Then the uninstall has kept the file "notes.txt" with the text "Notes of lib" of "lib@tools" in the project scope
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry after a cancellation fetches only the rest
    Given the git repository "one" holds these plugins:
      | name  | version | path |
      | one   | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name  | version | path |
      | two   | 1.0.0   |      |
    Given the git repository "three" holds these plugins:
      | name  | version | path |
      | three | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | one   | github      | one        | false  |
      | two   | github      | two        | false  |
      | three | github      | three      | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds the response body for the plugin "two"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Fetching two@gits: 1 of 3 done   Cancel ^X"
    Then the git host is holding a request for "two"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    Then the plugin browser waits until it says "⊘ Fetch canceled: 1 fetched, 1 canceled, 1 not started. See Messages."
    When the git host stops holding the response body for the plugin "two"
    When the user presses "Escape Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Fetched 2 plugins of gits.  [project]
      /claude:plugin fetch @gits --scope project
      ⊘ Fetch canceled: 1 fetched, 1 canceled, 1 not started.  [project]
      /claude:plugin fetch @gits --scope project
      ✓ Fetched 2 plugins of gits.
      1\u20132 of 2
      """
    Then the git host receives these requests:
      | method | path                                              | status  |
      | GET    | /acme/two.git/info/refs?service=git-upload-pack   | 200     |
      | POST   | /acme/two.git/git-upload-pack                     | 200     |
      | POST   | /acme/two.git/git-upload-pack                     | 200     |
      | GET    | /acme/three.git/info/refs?service=git-upload-pack | 200     |
      | POST   | /acme/three.git/git-upload-pack                   | 200     |
      | POST   | /acme/three.git/git-upload-pack                   | 200     |
    When the user presses "Down Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Open marketplace
      Retry
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A failed fetch shows no credential of its source
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | url         | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the address of the plugin "ghp" of the marketplace "gits" carries a user, a password and a token
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      Install
      ❯ Fetch
      Info
      ⊘ Fetch failed for ghp: source missing. See Messages.
      """
    Then the terminal has exposed no source credentials
    When the user presses "Down Enter" in the plugin browser
    Then the terminal has exposed no source credentials
    When the user presses "Escape Escape Right Right Right Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Open plugin
      Retry
      Dismiss message
      """
    Then the terminal has exposed no source credentials
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      ❯ Install
      Fetch
      Info
      ⊘ Install failed for ghp: source missing. See Messages.
      """
    Then the terminal has exposed no source credentials
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ⊘ Install failed for ghp: source missing.  [project]
      /claude:plugin install ghp@gits --scope project
      ❯ ⊘ Fetch failed for ghp: source missing.  [project]
      /claude:plugin fetch ghp@gits --scope project
      1\u20132 of 2
      """
    When the user presses "Up Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Open plugin
      Retry
      Dismiss message
      """
    Then the terminal has exposed no source credentials

  Scenario: Retry changes a dependency that no configuration declares
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin uninstall app@tools --scope project"
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lib (installed)  @tools  [project]
      ⊘ Disable failed for lib: lock held. See Messages.
      1\u20131 of 1
      """
    When the user presses "Enter End Up Enter End Enter Right Enter Escape Right Right Down Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the other process releases the state lock of the project scope
    When the user presses "Escape Home Enter Down Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Uninstalled lib.  [project]
      /claude:plugin uninstall lib@tools --scope project --prune
      ⊘ Uninstall failed for lib: lock held.  [project]
      /claude:plugin uninstall lib@tools --scope project --prune
      ⊘ Disable failed for lib: lock held.  [project]
      /claude:plugin disable lib@tools --scope project
      ✓ Uninstalled lib.
      1\u20133 of 3   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds no plugins

  Scenario: Retry repeats a fetch that failed before it named a plugin
    Given the git repository "one" holds these plugins:
      | name | version | path |
      | one  | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name | version | path |
      | two  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | one  | github      | one        | false  |
      | two  | github      | two        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down" in the plugin browser
    When the installation record of the project scope is rewritten as release "0.23.0" wrote it
    When the user presses "Enter" in the plugin browser
    When the user presses "Escape Right Enter" in the plugin browser
    Then the browser reports "Retry repeats the entire batch." and "/claude:plugin fetch @gits --scope project" without reload
    Then the message offers these actions:
      """
      ❯ Open marketplace
      Retry
      Dismiss message
      """
    When the user runs "/claude:plugin reset --scope project"
    Then the result lists these marketplaces:
      | name | scope   | status |
      | gits | project | added  |
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Fetched 2 plugins of gits.  [project]
      /claude:plugin fetch @gits --scope project
      ⊘ project scope refused: this release does not read its state.json (schema version 3), so nothing was changed.
      Run /claude:plugin reset --scope project --keep-data to rebuild it. Could not refresh the browser. Close it and
      try again.  [project]
      /claude:plugin fetch @gits --scope project
      ✓ Fetched 2 plugins of gits.
      1\u20132 of 2
      """

  Scenario: A failed batch can be tried again from its message
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (2)
      ❯ Install 2 plugins
      ⊘ Install failed: lock held. See Messages.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these boxes:
      """
        [x] ○ app (available)  @tools  [project]
      ❯ [x] ○ kit (available)  @tools  [project]
      """
    When the user presses "Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Install failed: lock held.
      app@tools: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      kit@tools: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin install app@tools --scope project
      /claude:plugin install kit@tools --scope project
      ❯ Retry
      Dismiss message
      """
    When the other process releases the state lock of the project scope
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed 2 plugins.  [project]
      /claude:plugin install app@tools --scope project  +1 more
      ⊘ Install failed: lock held.  [project]
      /claude:plugin install app@tools --scope project  +1 more
      ✓ Installed 2 plugins.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Down Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | kit@tools | 1.0.0   | true    |
    When the user presses "Escape Left Left Left" in the plugin browser
    Then the plugin browser shows these hints:
      """
      Ctrl+F filters
      ← → tabs · Esc close
      """

  Scenario: Retry installs only the rest, with the choices of the first attempt
    Given the git repository "one" holds these plugins:
      | name | version | path |
      | one  | 1.0.0   |      |
    Given the git repository "one" adds this file "agents/helper.md" to the plugin "one":
      """
      ---
      name: helper
      description: Helps with the task.
      model: sonnet
      ---

      Help with the task.
      """
    Given the git repository "two" holds these plugins:
      | name | version | path |
      | two  | 1.0.0   |      |
    Given the git repository "two" adds this file "agents/writer.md" to the plugin "two":
      """
      ---
      name: writer
      description: Writes the text.
      model: sonnet
      ---

      Write the text.
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | one  | github      | one        | false  |
      | two  | github      | two        | false  |
    Given the marketplace "gits" is added to the user scope
    Given the git host answers 404 for the plugin "one"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Home Left Down Right End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      [x] ◌ one (remote)  @gits  [project]
      ❯ [x] ◌ one (remote)  @gits  [user]
      ⊘ Installed two in Project scope. Failed: one. See Messages.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed two in Project scope. Failed: one.
      one@gits: source missing.
      git clone --depth failed: repository-not-found, exit code 128
      git printed: Cloning into 'mirror-a649bb18763f'...; fatal: repository 'https://{git host}/acme/one.git/'
      not found
      fetched https://{git host}/acme/one.git
      two@gits: Running agents requires pi-subagents. Install pi-subagents to use them.
      Scope: [project]
      /claude:plugin install one@gits --scope project --local
      /claude:plugin install two@gits --scope project --local
      ❯ Open plugin
      Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the git host serves the plugin "one" again
    When the user presses "Down Enter" in the plugin browser
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/one.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/one.git/git-upload-pack                   | 200    |
      | POST   | /acme/one.git/git-upload-pack                   | 200    |
      | GET    | /acme/one.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/one.git/git-upload-pack                   | 200    |
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed one. Running agents requires pi-subagents. Install pi-subagents to use them.  [project]
      /claude:plugin install one@gits --scope project --local
      ⊘ Installed two in Project scope. Failed: one.  [project]
      /claude:plugin install one@gits --scope project --local  +1 more
      ✓ Installed one. Running agents requires pi-subagents. Install pi-subagents to use them.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | one@gits | 1.0.0   | true    |
      | two@gits | 1.0.0   | true    |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id       |
      | two@gits |
      | one@gits |
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-one-helper.md" with this text:
      """
      ---
      name: one:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-one-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: one
        sourceAgent: helper
        sourcePath: {project dir}/.pi/pi-claude-marketplace/plugin-clones/a649bb18763f-{one revision 2}/agents/helper.md
        originalModel: sonnet
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Help with the task.
      """

  Scenario: Retry leaves out what another Pi installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (2)
      ❯ Install 2 plugins
      ⊘ Install failed: lock held. See Messages.
      """
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    When the other process releases the state lock of the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id | name | status | reasons | scope | version |
      | tools | project | app@tools | app | installed | | project | 1.0.0 |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed kit.  [project]
      /claude:plugin install kit@tools --scope project
      ⊘ Install failed: lock held.  [project]
      /claude:plugin install app@tools --scope project  +1 more
      ✓ Installed kit.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | kit@tools | 1.0.0   | true    |

  Scenario: Retry asks again when Partial would leave out more
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Down Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Install failed: lock held. See Messages."
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    When the other process releases the state lock of the project scope
    When the user runs "/claude:plugin install kit@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id | name | status | reasons | scope | version |
      | tools | project | kit@tools | kit | installed | | project | 1.0.0 |
    When the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
      | moved  | CwdChanged   |         |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@tools
      Status: partially available · Version: 1.0.0
      ⊖ Hook: ConfigChange · unsupported
      ⊖ Hook: CwdChanged · unsupported
      Skills · supported
      ⊘ unsupported hooks
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      Install
      ⊘ The offer changed. Check it again.
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed app. Omitted: unsupported hooks."
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | kit@tools | 1.0.0   | true    |

  Scenario: Retry asks again when only a hidden part of the source changed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" has the stored url source "https://example.test/m?token=demo" in the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Install failed for app: lock held. See Messages."
    When the marketplace "tools" has the stored url source "https://example.test/m?token=replacement" in the project scope
    When the other process releases the state lock of the project scope
    When the user presses "Escape Right Right Right Enter Down Enter" in the plugin browser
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
      ❯ Install
      ⊘ The offer changed. Check it again.
      """
    Then the terminal has exposed no source credentials

  Scenario Outline: Retry asks nothing about a dependency that did not change
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  |         |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned | dependencies |
      | app  | github      | app        | false  | lib          |
    Given the marketplace "tools" is added to the user scope
    Given the git host holds its answer for the plugin "app"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i <keys>" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing app@tools: 0 of 2 done   Cancel ^X"
    Then the git host is holding a request for "app"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    When the git host gives its answer for the plugin "app"
    Then the plugin browser waits until it says "⊘ <first>. Installed as a dependency: lib. See Messages."
    Then the installation record of the <scope> scope gives "lib@tools" the provenance "dependency"
    When the user presses "Left Left Enter Down Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed lib."
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed lib.  [<scope>]
      /claude:plugin install lib@tools --scope <scope>
      ⊘ <first>. Installed as a dependency: lib.  [<scope>]
      /claude:plugin install app@tools --scope <scope>  +1 more
      ✓ Installed lib.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the <scope> scope gives "lib@tools" the provenance "explicit"

    Examples:
      | scope   | keys          | first                          |
      | user    | Up End        | Installed app                  |
      | project | Home Left End | Installed app in Project scope |

  Scenario Outline: Retry keeps the version of a dependency whose source has a newer one
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned | dependencies |
      | app  | github      | app        | false  | lib          |
    Given the marketplace "tools" is added to the user scope
    Given the git host holds its answer for the plugin "app"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i <keys>" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing app@tools: 0 of 2 done   Cancel ^X"
    Then the git host is holding a request for "app"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    When the git host gives its answer for the plugin "app"
    Then the plugin browser waits until it says "⊘ <first>. Installed as a dependency: lib. See Messages."
    Then the installation record of the <scope> scope gives "lib@tools" the provenance "dependency"
    When the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0" }
      """
    When the published plugin "lib" of the marketplace "tools" has the skill "more" described as "More checks" with this body:
      """
      Check more.
      """
    When the user presses "Left Left Enter Down Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed lib. It stays at version 1.0.0."
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed lib. It stays at version 1.0.0.  [<scope>]
      /claude:plugin install lib@tools --scope <scope>
      ⊘ <first>. Installed as a dependency: lib.  [<scope>]
      /claude:plugin install app@tools --scope <scope>  +1 more
      ✓ Installed lib. It stays at version 1.0.0.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the <scope> scope gives "lib@tools" the provenance "explicit"
    Then the installation record of the <scope> scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
    Then the <scope> scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
      | skill | lib-skill |

    Examples:
      | scope   | keys          | first                          |
      | user    | Up End        | Installed app                  |
      | project | Home Left End | Installed app in Project scope |

  Scenario: Retry asks about a changed dependency that is disabled in the scope that the user chose
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned | dependencies |
      | app  | github      | app        | false  | lib          |
    Given the marketplace "tools" is added to the user scope
    Given the git host holds its answer for the plugin "app"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing app@tools: 0 of 2 done   Cancel ^X"
    Then the git host is holding a request for "app"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    When the git host gives its answer for the plugin "app"
    Then the plugin browser waits until it says "⊘ Installed app. Installed as a dependency: lib. See Messages."
    When the user has run "/claude:plugin disable app@tools --scope user"
    When the user has run "/claude:plugin disable lib@tools --scope user"
    Then the installation record of the user scope gives "lib@tools" the provenance "dependency"
    When the published plugin "lib" of the marketplace "tools" has the skill "more" described as "More checks" with this body:
      """
      Check more.
      """
    When the user presses "Left Left Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · lib
      ○ lib@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      ⊘ The offer changed. Check it again.
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed lib."
    Then the installation record of the user scope gives "lib@tools" the provenance "explicit"
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
      | lib@tools | 1.0.0   | true    |

  Scenario: Retry keeps Partial for dependencies that leave out the same
    Given the git repository "far" holds these plugins:
      | name | version | path |
      | far  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies  |
      | app  | 1.0.0   | far, kit, lib |
      | kit  |         |               |
      | lib  |         |               |
    Given the published plugin "kit" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | moved | CwdChanged |         |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | far  | github      | far        | false  |
    Given the marketplace "tools" is added to the user scope
    Given the git host holds its answer for the plugin "far"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Down Space Down Space i Left Down Down Space End" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing app@tools: 0 of 3 done   Cancel ^X"
    Then the git host is holding a request for "far"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    When the git host gives its answer for the plugin "far"
    Then the plugin browser waits until it says "⊘ ⚠ Content left out. Installed app in Project scope. Installed as a dependency: kit, lib. See Messages."
    When the user presses "Left Left Enter Down Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed 2 plugins in Project scope."
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed 2 plugins in Project scope.  [project]
      /claude:plugin install kit@tools --scope project --partial  +1 more
      ⊘ ⚠ Content left out. Installed app in Project scope. Installed as a dependency: kit, lib.  [project]
      /claude:plugin install app@tools --scope project --partial  +2 more
      ✓ Installed 2 plugins in Project scope.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope gives "kit@tools" the provenance "explicit"
    Then the installation record of the project scope gives "lib@tools" the provenance "explicit"

  Scenario: Retry installs nothing in part when one plugin would lose more
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "kit" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Down Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Install failed: lock held. See Messages."
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    When the other process releases the state lock of the project scope
    When the published plugin "kit" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
      | moved  | CwdChanged   |         |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Needs Partial: app, kit. See Selected plugins.  [project]
      /claude:plugin install app@tools --scope project  +1 more
      ⊘ Install failed: lock held.  [project]
      /claude:plugin install app@tools --scope project --partial  +1 more
      ⊘ Needs Partial: app, kit. See Selected plugins.
      1\u20132 of 2
      """
    Then the project scope has no installed plugins

  Scenario: A new version of one plugin takes the consent to Partial from the others
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Down Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Install failed: lock held. See Messages."
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    When the other process releases the state lock of the project scope
    When the published plugin "kit" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "kit", "version": "2.0.0" }
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed kit. Needs Partial: app.  [project]
      /claude:plugin install app@tools --scope project  +1 more
      ⊘ Install failed: lock held.  [project]
      /claude:plugin install app@tools --scope project --partial  +1 more
      ✓ Installed kit. Needs Partial: app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | kit@tools | 2.0.0   | true    |

  Scenario: A new dependency of a plugin that needs Partial takes the consent from every plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | new  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the published plugin "new" of the marketplace "tools" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | moved | CwdChanged |         |
    Given the published plugin "kit" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "kit", "version": "1.0.0", "outputStyles": "./styles" }
      """
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Down Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Install failed: lock held. See Messages."
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    When the other process releases the state lock of the project scope
    When the published plugin "kit" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "kit", "version": "1.0.0", "outputStyles": "./styles", "dependencies": ["new"] }
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Needs Partial: app, kit. See Selected plugins.  [project]
      /claude:plugin install app@tools --scope project  +1 more
      ⊘ Install failed: lock held.  [project]
      /claude:plugin install app@tools --scope project --partial  +1 more
      ⊘ Needs Partial: app, kit. See Selected plugins.
      1\u20132 of 2
      """
    Then the project scope has no installed plugins

  Scenario: A new version of an enabled dependency takes the consent to Partial from the others
    Given the git repository "far" holds these plugins:
      | name | version | path |
      | far  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | far, lib     |
      | kit  | 1.0.0   |              |
      | lib  | 1.0.0   |              |
    Given the published plugin "kit" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | far  | github      | far        | false  |
    Given the marketplace "tools" is added to the project scope
    Given the git host holds its answer for the plugin "far"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Down Space Down Space i Down Space End" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing app@tools: 0 of 3 done   Cancel ^X"
    Then the git host is holding a request for "far"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    When the git host gives its answer for the plugin "far"
    Then the plugin browser waits until it says "⊘ Installed app. Installed as a dependency: lib. Not started: kit. See Messages."
    When the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "outputStyles": "./styles" }
      """
    When the user presses "Left Left Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed lib. Needs Partial: kit.  [project]
      /claude:plugin install kit@tools --scope project  +1 more
      ⊘ Installed app. Installed as a dependency: lib. Not started: kit.  [project]
      /claude:plugin install app@tools --scope project --partial  +2 more
      ✓ Installed lib. Needs Partial: kit.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope gives "lib@tools" the provenance "explicit"
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | far@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |

  Scenario: Retry asks again while another plugin of the attempt still needs Partial
    Given the git repository "zed" holds these plugins:
      | name | version | path |
      | zed  | 1.0.0   |      |
    Given the git repository "zed" adds this file "hooks/hooks.json" to the plugin "zed":
      """
      { "hooks": { "ConfigChange": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | util         |
      | util | 1.0.0   |              |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | zed  | github      | zed        | false  |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" no longer holds the files of the plugin "util"
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Down Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Nothing installed. Failed: app. Needs Partial: zed. See Messages."
    When the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | util         |
      | util | 1.0.0   |              |
    When the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | zed  | github      | zed        | false  |
    When the user presses "Escape Right Right Right Enter Enter" in the plugin browser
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
      ❯ Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Install
      ⊘ app needs Partial.
      """
    Then the project scope has no installed plugins
    When the user presses "Down Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed app. Omitted: unsupported hooks. util@tools installed"
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | util@tools | 1.0.0   | true    |

  Scenario: Retry brings in no plugin that still needs Partial
    Given the git repository "zed" holds these plugins:
      | name | version | path |
      | zed  | 1.0.0   |      |
    Given the git repository "zed" adds this file "hooks/hooks.json" to the plugin "zed":
      """
      { "hooks": { "ConfigChange": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | util         |
      | kit  | 1.0.0   | util, zed    |
      | util | 1.0.0   |              |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | zed  | github      | zed        | false  |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" no longer holds the files of the plugin "util"
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space i Down Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Nothing installed. Failed: app, kit. Needs Partial: zed. See Messages."
    When the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | util         |
      | kit  | 1.0.0   | util, zed    |
      | util | 1.0.0   |              |
    When the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | zed  | github      | zed        | false  |
    When the user presses "Escape Right Right Right Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Nothing installed. Failed: kit. Needs Partial: app.  [project]
      /claude:plugin install app@tools --scope project  +1 more
      ⊘ Nothing installed. Failed: app, kit. Needs Partial: zed.  [project]
      /claude:plugin install app@tools --scope project --partial  +2 more
      ⊘ Nothing installed. Failed: kit. Needs Partial: app. See Messages.
      1\u20132 of 2
      """
    Then the project scope has no installed plugins
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Nothing installed. Failed: kit. Needs Partial: app.
      app@tools: needs Partial.
      kit@tools: dependency failed.
      zed@tools: Plugin "zed" is not installable: unsupported hooks
      kit@tools: util@tools failed (dependency failed)
      Scope: [project]
      /claude:plugin install app@tools --scope project
      /claude:plugin install kit@tools --scope project
      ❯ Retry
      Dismiss message
      """
    When the user presses "Escape Left Left Left i Down Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ ⚠ Content left out. Installed 3 plugins."
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | kit@tools  | 1.0.0   | true    |
      | util@tools | 1.0.0   | true    |
      | zed@tools  | 1.0.0   | true    |

  Scenario: A declared plugin that comes in as a dependency can still be made explicit
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned | dependencies |
      | app  | github      | app        | false  | lib          |
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | lib    |         |
    Given the git host holds its answer for the plugin "app"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing app@tools: 0 of 2 done   Cancel ^X"
    Then the git host is holding a request for "app"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    When the git host gives its answer for the plugin "app"
    Then the plugin browser waits until it says "⊘ Installed app. Installed as a dependency: lib. See Messages."
    Then the installation record of the project scope gives "lib@tools" the provenance "dependency"
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed app. Installed as a dependency: lib.
      app@tools: lib@tools installed
      lib@tools: installed as a dependency of another plugin.
      Scope: [project]
      /claude:plugin install app@tools --scope project
      /claude:plugin install lib@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed lib."
    Then the installation record of the project scope gives "lib@tools" the provenance "explicit"

  Scenario: A plugin that is declared but not installed can be tried again
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    |         |
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Install failed for app: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin install app@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the other process releases the state lock of the project scope
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed app.  [project]
      /claude:plugin install app@tools --scope project
      ⊘ Install failed for app: lock held.  [project]
      /claude:plugin install app@tools --scope project
      ✓ Installed app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Retry of an update repeats its scope, configuration and options
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Up Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● upgradable
      Marketplace:  tools
      Scope:        project (Local)
      Version:      1.0.0
      Components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ⊘ Update failed for app: lock held. See Messages.
      """
    When the user presses "Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Update failed for app: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin update app@tools --scope project --local --partial
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the other process releases the state lock of the project scope
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated app: 1.0.0 → 2.0.0.  [project]
      /claude:plugin update app@tools --scope project --local --partial
      ⊘ Update failed for app: lock held.  [project]
      /claude:plugin update app@tools --scope project --local --partial
      ✓ Updated app: 1.0.0 → 2.0.0.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry asks before reinstalling without Keep data
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter End Enter" in the plugin browser
    When the user presses "Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reinstall failed for app: lock held.
      Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.
      Lock file is already being held
      Scope: [user]
      /claude:plugin reinstall app@tools --scope user
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the user scope
    When the other process releases the state lock of the user scope
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Scope: User (all projects)
      Configuration: Base
      ❯ [ ] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      """
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the user scope
    When the user presses "Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Reinstalled app. Data kept.  [user]
      /claude:plugin reinstall app@tools --scope user --keep-data
      ⊘ Reinstall failed for app: lock held.  [user]
      /claude:plugin reinstall app@tools --scope user
      ✓ Reinstalled app. Data kept.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the user scope
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry of a reinstall keeps the choice about saved data
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter Space End Enter" in the plugin browser
    When the user presses "Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reinstall failed for app: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin reinstall app@tools --scope project --keep-data
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the other process releases the state lock of the project scope
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Reinstalled app. Data kept.  [project]
      /claude:plugin reinstall app@tools --scope project --keep-data
      ⊘ Reinstall failed for app: lock held.  [project]
      /claude:plugin reinstall app@tools --scope project --keep-data
      ✓ Reinstalled app. Data kept.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry of an update asks again when it would leave out more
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
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Space End Enter" in the plugin browser
    When the user presses "Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Update failed for lib: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin update lib@tools --scope project --partial
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the user notes both scopes' declarations and staged files
    When the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
      | setup  | Setup        |         |
    When the other process releases the state lock of the project scope
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · lib
      Update available: 1.0.0 → 2.0.0
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Partial (omit unsupported components)
      Info
      Update
      ⊘ The offer changed. Check it again.
      """
    Then both scopes' declarations and staged files are unchanged
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |
    When the user presses "Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated lib: 1.0.0 → 2.0.0. Omitted: unsupported hooks.  [project]
      /claude:plugin update lib@tools --scope project --partial
      ⊘ The offer changed. Check it again.  [project]
      /claude:plugin update lib@tools --scope project --partial
      ⊘ Update failed for lib: lock held.  [project]
      /claude:plugin update lib@tools --scope project --partial
      ✓ Updated lib: 1.0.0 → 2.0.0. Omitted: unsupported hooks.
      1\u20133 of 3   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 2.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry of the last plugin shows the offer that needs Partial now
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install lib@gits --scope project"
    Given the git host answers 404 for the marketplace "gits"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter Down Enter" in the plugin browser
    When the user presses "Escape Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Update failed: network error.
      gits [project]: network error.
      404 on https://{git host}/acme/gits.git
      git ls-remote failed: repository-not-found, exit code 128
      git printed: fatal: repository 'https://{git host}/acme/gits.git/' not found
      lib@gits [project]: not started.
      Scope: [project]
      /claude:plugin update --scope project
      ❯ Retry
      Dismiss message
      """
    When the marketplace "gits" offers these plugins:
      | name | version |
      | lib  | 3.0.0   |
    When the published plugin "lib" of the marketplace "gits" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    When the git host serves the marketplace "gits" again
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update · lib
      Update available: 1.0.0 → 3.0.0
      Scope: Project (this repository)
      Configuration: Base
      [ ] Partial (omit unsupported components)
      Info
      ❯ Update
      ⊘ lib needs Partial. Info lists what it omits.
      """
    When the user presses "Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● lib@gits [project]
      Version: 1.0.0
      Status: partially upgradable
      No description provided.
      Skills · supported
      Update available: 1.0.0 → 3.0.0
      The current installation is supported. Updating introduces unsupported content:
      ⊖ Hook: ConfigChange · unsupported
      Skills · supported
      """
    When the user presses "Escape Home Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated lib: 1.0.0 → 3.0.0. Omitted: unsupported hooks.  [project]
      /claude:plugin update lib@gits --scope project --partial
      ⊘ lib needs Partial. Info lists what it omits.  [project]
      /claude:plugin update lib@gits --scope project
      ⊘ Update failed: network error.  [project]
      /claude:plugin update --scope project
      ✓ Updated lib: 1.0.0 → 3.0.0. Omitted: unsupported hooks.
      1\u20133 of 3   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@gits | 3.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry after several plugins runs only what is left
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
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name  | version |
      | three | 1.0.0   |
    Given the marketplace "more" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install one@gits --scope project"
    Given the user has run "/claude:plugin install two@gits --scope project"
    Given the user has run "/claude:plugin install three@more --scope project --local"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | one  | 2.0.0   |
      | two  | 2.0.0   |
    Given the marketplace "more" offers these plugins:
      | name  | version |
      | three | 2.0.0   |
    Given the git host answers 404 for the marketplace "gits"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter Down Enter" in the plugin browser
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/gits.git/info/refs?service=git-upload-pack | 404    |
      | GET    | /acme/gits.git/info/refs?service=git-upload-pack | 404    |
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
      | id         | version | enabled |
      | app@tools  | 2.0.0   | true    |
      | one@gits   | 1.0.0   | true    |
      | three@more | 1.0.0   | true    |
      | two@gits   | 1.0.0   | true    |
    When the user presses "Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 1 plugin. Failed: gits. Not started: one, two, three.
      gits [project]: network error.
      404 on https://{git host}/acme/gits.git
      git ls-remote failed: repository-not-found, exit code 128
      git printed: fatal: repository 'https://{git host}/acme/gits.git/' not found
      app@tools [project]: 1.0.0 → 2.0.0.
      one@gits [project]: not started.
      two@gits [project]: not started.
      three@more [project]: not started.
      Scope: [project]
      /claude:plugin update --scope project
      ❯ Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/gits.git/info/refs?service=git-upload-pack | 404    |
      | GET    | /acme/gits.git/info/refs?service=git-upload-pack | 404    |
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Updated 1 plugin. Failed: one. Not started: two.  [project]
      /claude:plugin update one@gits --scope project  +2 more
      ⊘ Updated 1 plugin. Failed: gits. Not started: one, two, three.  [project]
      /claude:plugin update --scope project
      ⊘ Updated 1 plugin. Failed: one. Not started: two. See Messages.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 2.0.0   | true    |
      | one@gits   | 1.0.0   | true    |
      | three@more | 2.0.0   | true    |
      | two@gits   | 1.0.0   | true    |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id         |
      | three@more |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 1 plugin. Failed: one. Not started: two.
      one@gits [project]: network error.
      404 on https://{git host}/acme/gits.git
      git ls-remote failed: repository-not-found, exit code 128
      git printed: fatal: repository 'https://{git host}/acme/gits.git/' not found
      two@gits [project]: not started.
      three@more [project]: 1.0.0 → 2.0.0.
      Scope: [project]
      /claude:plugin update one@gits --scope project
      /claude:plugin update two@gits --scope project
      /claude:plugin update three@more --scope project --local
      ❯ Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the git host serves the marketplace "gits" again
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated 2 plugins.  [project]
      /claude:plugin update one@gits --scope project  +1 more
      ⊘ Updated 1 plugin. Failed: one. Not started: two.  [project]
      /claude:plugin update one@gits --scope project  +2 more
      ⊘ Updated 1 plugin. Failed: gits. Not started: one, two, three.  [project]
      /claude:plugin update --scope project
      ✓ Updated 2 plugins.
      1\u20133 of 3   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 2.0.0   | true    |
      | one@gits   | 2.0.0   | true    |
      | three@more | 2.0.0   | true    |
      | two@gits   | 2.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry of several plugins goes on after the browser closes
    Given the git repository "one" holds these plugins:
      | name | version | path |
      | one  | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name | version | path |
      | two  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | one  | github      | one        | false  |
      | two  | github      | two        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install one@gits --scope project"
    Given the user has run "/claude:plugin install two@gits --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the git repository "one" holds these plugins:
      | name | version | path |
      | one  | 2.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name | version | path |
      | two  | 2.0.0   |      |
    Given the git host answers 404 for the plugin "one"
    Given the git host answers 404 for the plugin "two"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Updated 1 plugin. Failed: one, two. See Messages."
    When the git host serves the plugin "one" again
    When the git host serves the plugin "two" again
    When the git host holds its answer for the plugin "one"
    When the user presses "Escape Right Right Enter" in the plugin browser
    When the user presses "Enter", which reads the lists and then says "Updating one@gits: 0 of 2 done"
    Then the git host is holding a request for "one"
    Then the browser says "Updating one@gits: 0 of 2 done" above its hints
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the git host gives its answer for the plugin "one"
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
      | one@gits  | 2.0.0   | true    |
      | two@gits  | 2.0.0   | true    |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated 2 plugins.  [project]
      /claude:plugin update one@gits --scope project  +1 more
      ⊘ Updated 1 plugin. Failed: one, two.  [project] [user]
      /claude:plugin update
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry of a prune repeats it in the same scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | gone | 1.0.0   | lib, old     |
      | lib  | 1.0.0   |              |
      | mine | 1.0.0   | own          |
      | old  | 1.0.0   |              |
      | own  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given the user has run "/claude:plugin install mine@tools --scope project"
    Given the user has run "/claude:plugin uninstall mine@tools --scope project"
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the user scope are remembered
    When the user presses "Right Ctrl+A End Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      Scope: ( ) Project (this repository)  (x) User (all projects)
      [ ] Dry run
      The saved data of what it removes is deleted.
      ❯ Prune
      ⊘ Prune failed: lock held. See Messages.
      """
    Then the files of the user scope are unchanged
    When the user presses "Escape Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Prune failed: lock held.
      Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.
      Lock file is already being held
      Scope: [user]
      /claude:plugin prune --scope user
      ❯ Retry
      Dismiss message
      """
    When the other process releases the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Pruned 2 unused dependencies: lib@tools, old@tools  [user]
      /claude:plugin prune --scope user
      ⊘ Prune failed: lock held.  [user]
      /claude:plugin prune --scope user
      ✓ Pruned 2 unused dependencies: lib@tools, old@tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | own@tools | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry asks again when Local would undo the install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given a config in scope user and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      ⊘ Install failed for app: lock held. See Messages.
      """
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser marks the row "Open plugin"
    When the other process releases the state lock of the user scope
    When a config in scope user and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install anyway?
      Apply will disable these plugins in User scope.
      app@tools (Local)
      Cancel    Install
      """
    When the user presses "Escape" in the plugin browser
    Then the installation record of the user scope holds no plugins
    When the user presses "Enter Down Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed app.  [user]
      /claude:plugin install app@tools --scope user --partial
      ⊘ Install failed for app: lock held.  [user]
      /claude:plugin install app@tools --scope user --partial
      ✓ Installed app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.local.json" file of the user scope declares these plugins:
      | id        | enabled |
      | app@tools | false   |
