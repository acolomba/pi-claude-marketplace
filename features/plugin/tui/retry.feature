Feature: Plugin TUI retry

  A message of a failed or canceled operation offers Retry while a new attempt can still change something.
  A loopback https git host serves the plugin repositories and refuses some of them. A process of the test holds the
  state lock where another Pi would hold it.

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
    When the user presses "Right Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (2)
      ❯ Fetch plugins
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
      [ ] Map model (Claude to Pi)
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
    When the user presses "Right Enter End Up Enter Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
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
      Any plugins that require this plugin will be disabled on the next load.
      Leave unused dependency installations in place.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the other process releases the state lock of the project scope
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Uninstall failed for app: lock held.  [project]
      /claude:plugin uninstall app@tools --scope project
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
      /claude:plugin uninstall app@tools --scope project
      ⊘ Uninstall failed for app: lock held.  [project]
      /claude:plugin uninstall app@tools --scope project
      ✓ Uninstalled app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins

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
    When the user presses "Right Right Enter Down" in the plugin browser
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
    When the user presses "Enter End Up Enter Enter Right Enter Escape Right Right Down Enter" in the plugin browser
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
      /claude:plugin uninstall lib@tools --scope project
      ⊘ Uninstall failed for lib: lock held.  [project]
      /claude:plugin uninstall lib@tools --scope project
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
    When the user presses "Right Right Enter Down" in the plugin browser
    When the installation record of the project scope is rewritten as release "0.23.0" wrote it
    When the user presses "Enter" in the plugin browser
    When the user presses "Escape Right Enter" in the plugin browser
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
