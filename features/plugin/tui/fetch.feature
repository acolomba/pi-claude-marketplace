Feature: Plugin TUI fetch

  Fetch downloads one plugin of a git source from its page, so that the browser can show what the plugin contains.
  A loopback https git host serves the plugin repositories and logs the requests that Pi makes.

  Scenario: Fetching a plugin shows what it contains
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the git host receives no request
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      ❯ Fetch
      Info
      """
    Then the git host receives no request
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ○ available
      Marketplace:  gits
      Version:      1.0.0
      Components: Skills
      Install
      ❯ Fetch
      Info
      ✓ Fetched ghp.
      """
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ ghp@gits [project]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      """
    Then the git host receives no request
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ ghp (available)  @gits  [project]
      1\u20131 of 1
      """
    When the user presses "Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetched ghp.
      Scope: [project]
      /claude:plugin fetch ghp@gits --scope project
      ❯ Open plugin
      Dismiss message
      """
