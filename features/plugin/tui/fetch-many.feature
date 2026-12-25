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
      Fetch plugins
      """
    Then the git host receives no request
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   3 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (3)
      ❯ Fetch plugins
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
    When the user presses "Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      ❯ ○ app (available)  [project]
      ○ one (available)  [project]
      ○ two (available)  [project]
      1\u20133 of 3
      """
    When the user presses "Escape Escape Right Enter" in the plugin browser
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
      Fetch plugins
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
    When the user presses "Right Right Enter Down" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Fetching two@gits: 1 of 3 done   Cancel ^X"
    Then the git host is holding a request for "two"
    Then the git host receives these requests:
      | method | path                                              | status  |
      | GET    | /acme/one.git/info/refs?service=git-upload-pack   | 200     |
      | POST   | /acme/one.git/git-upload-pack                     | 200     |
      | POST   | /acme/one.git/git-upload-pack                     | 200     |
      | GET    | /acme/two.git/info/refs?service=git-upload-pack   | pending |
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    Then the git host sees the request for "two" end early
    Then the plugin browser waits until it says "⊘ Fetch canceled: 1 fetched, 1 canceled, 1 not started."
    Then the git host receives no request
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      Source:      {home}/marketplaces/gits
      Available:   3 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (3)
      ❯ Fetch plugins
      ⊘ Fetch canceled: 1 fetched, 1 canceled, 1 not started.
      """
    When the user presses "Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ gits [project]
      ❯ ○ one (available)  [project]
      ◌ three (remote)  [project]
      ◌ two (remote)  [project]
      1\u20133 of 3
      """
    When the user presses "Escape Escape Right Enter" in the plugin browser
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
      Dismiss message
      """
    Then the config and installation record bytes of the project scope are unchanged
