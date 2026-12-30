Feature: Plugin TUI fetch many

  A fetch of a marketplace, of a scope or of everything downloads one plugin after another. The browser says how far it
  is, and Cancel stops it. A loopback https git host serves the plugin repositories, holds the answer for one of them
  where a scenario needs a running fetch, and logs the requests that Pi makes.

  Scenario: Fetching the plugins of a marketplace says how many
    Given the git repository "one" holds these plugins:
      | name  | version | path |
      | one   | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name  | version | path |
      | two   | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | one   | github      | one        | false  |
      | two   | github      | two        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   3 plugins
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (3)
      Update marketplace
      Fetch plugins
      Enable autoupdate
      Remove marketplace
      """
    Then the git host receives no request
    When the user presses "Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   3 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (3)
      Update marketplace
      ❯ Fetch plugins
      Enable autoupdate
      Remove marketplace
      ✓ Fetched 2 plugins of gits.
      """
    Then the git host receives these requests:
      | method | path                                              | status  |
      | GET    | /acme/one.git/info/refs?service=git-upload-pack   | 200     |
      | POST   | /acme/one.git/git-upload-pack                     | 200     |
      | POST   | /acme/one.git/git-upload-pack                     | 200     |
      | GET    | /acme/two.git/info/refs?service=git-upload-pack   | 200     |
      | POST   | /acme/two.git/git-upload-pack                     | 200     |
      | POST   | /acme/two.git/git-upload-pack                     | 200     |
    When the user presses "Home Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      ❯ ○ app (available)  [project]
      ○ one (available)  [project]
      ○ two (available)  [project]
      1\u20133 of 3
      """
    When the user presses "Escape Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetched 2 plugins of gits.
      Scope: [project]
      /claude:plugin fetch @gits --scope project
      ❯ Open marketplace
      Dismiss message
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   3 plugins
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (3)
      Update marketplace
      Fetch plugins
      Enable autoupdate
      Remove marketplace
      """

  Scenario: Canceling a fetch says what was fetched and what was not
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
    Given the config and installation record bytes of the project scope are remembered
    Given the git host holds the response body for the plugin "two"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Fetching two@gits: 1 of 3 done   Cancel ^X"
    Then the browser says "Fetching two@gits: 1 of 3 done   Cancel ^X" above its hints
    Then the git host is holding a request for "two"
    Then the git host receives these requests:
      | method | path                                              | status  |
      | GET    | /acme/one.git/info/refs?service=git-upload-pack   | 200     |
      | POST   | /acme/one.git/git-upload-pack                     | 200     |
      | POST   | /acme/one.git/git-upload-pack                     | 200     |
      | GET    | /acme/two.git/info/refs?service=git-upload-pack   | pending |
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    Then the git host sees the request for "two" end early
    Then the plugin browser waits until it says "⊘ Fetch canceled: 1 fetched, 1 canceled, 1 not started. See Messages."
    Then the git host receives no request
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   3 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (3)
      Update marketplace
      ❯ Fetch plugins
      Enable autoupdate
      Remove marketplace
      ⊘ Fetch canceled: 1 fetched, 1 canceled, 1 not started. See Messages.
      """
    When the user presses "Home Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      ❯ ○ one (available)  [project]
      ◌ three (remote)  [project]
      ◌ two (remote)  [project]
      1\u20133 of 3
      """
    When the user presses "Escape Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetch canceled: 1 fetched, 1 canceled, 1 not started.
      Fetched: one@gits
      Canceled: two@gits
      Not started: three@gits
      Scope: [project]
      /claude:plugin fetch @gits --scope project
      ❯ Open marketplace
      Retry
      Dismiss message
      """
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: A fetch of every plugin takes a scope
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
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | one   | github      | one        | false  |
      | two   | github      | two        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | three | github      | three      | false  |
    Given the marketplace "more" is added to the user scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Actions ^A
      """
    When the user presses "Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Fetch plugins
      Reinstall plugins
      Prune unused dependencies
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Fetch plugins
      Scope
      ❯ All
      Project
      User
      """
    Then the git host receives no request
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      ❯ Fetch plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ Fetched 3 plugins.
      """
    When the user presses "Escape Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ one (available)  @gits  [project]
      ○ three (available)  @more  [user]
      ○ two (available)  @gits  [project]
      1\u20133 of 3
      """
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetched 3 plugins.
      Scope: [project] [user]
      /claude:plugin fetch
      ❯ Dismiss message
      """

  Scenario: A scope with nothing to fetch cannot be chosen
    Given the git repository "one" holds these plugins:
      | name  | version | path |
      | one   | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | one   | github      | one        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Down Enter Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Fetch plugins
      Scope
      All
      ❯ Project
      User
      No sources need fetching in this scope
      """
    When the user presses "Down" in the plugin browser, which changes nothing
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      ❯ Fetch plugins
      Reinstall plugins
      Prune unused dependencies
      ✓ Fetched 1 plugin.
      """
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/one.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/one.git/git-upload-pack                   | 200    |
      | POST   | /acme/one.git/git-upload-pack                   | 200    |
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetched 1 plugin.
      Scope: [project]
      /claude:plugin fetch --scope project
      ❯ Dismiss message
      """

  Scenario: A canceled fetch can start again at once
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
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   3 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (3)
      Update marketplace
      ❯ Fetch plugins
      Enable autoupdate
      Remove marketplace
      ✓ Fetched 3 plugins of gits.
      """
    Then the project scope holds these git clones:
      | clone  | origin                          | revision           |
      | plugin | https://github.com/acme/one.git | {one revision 1} |
      | plugin | https://github.com/acme/three.git | {three revision 1} |
      | plugin | https://github.com/acme/two.git | {two revision 1} |

  Scenario: Closing the browser cancels the fetch that runs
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
    Given the config and installation record bytes of the project scope are remembered
    Given the git host holds the response body for the plugin "two"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Fetching two@gits: 1 of 3 done   Cancel ^X"
    Then the git host is holding a request for "two"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host sees the request for "two" end early
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ one (available)  @gits  [project]
      ◌ three (remote)  @gits  [project]
      ◌ two (remote)  @gits  [project]
      1\u20133 of 3
      """
    Then the tab strip names "Messages (1)"
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetch canceled: 1 fetched, 1 canceled, 1 not started.
      Fetched: one@gits
      Canceled: two@gits
      Not started: three@gits
      Scope: [project]
      /claude:plugin fetch @gits --scope project
      ❯ Open marketplace
      Retry
      Dismiss message
      """
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: A held scope fails only its own plugins
    Given the git repository "one" holds these plugins:
      | name  | version | path |
      | one   | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name  | version | path |
      | two   | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | one   | github      | one        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | two   | github      | two        | false  |
    Given the marketplace "more" is added to the user scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      ❯ Fetch plugins
      Reinstall plugins
      Prune unused dependencies
      ⊘ Fetched 1 of 2 plugins. See Messages.
      """
    When the user presses "Escape Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◌ one (remote)  @gits  [project]
      ○ two (available)  @more  [user]
      1\u20132 of 2
      """
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetched 1 of 2 plugins.
      one@gits: lock held.
      Scope: [project] [user]
      /claude:plugin fetch
      ❯ Retry
      Dismiss message
      """
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
