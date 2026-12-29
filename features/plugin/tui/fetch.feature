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
      ❯ Install
      Fetch
      Info
      """
    Then the git host receives no request
    When the user presses "Down Enter" in the plugin browser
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

  Scenario: A plugin with nothing to fetch offers no Fetch
    Given the git repository "pin" holds these plugins:
      | name | version | path |
      | pin  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | pin  | github      | pin        | true   |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @gits  [project]
      ◌ pin (remote)  @gits  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ○ available
      Marketplace:  gits
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ pin
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      ❯ Install
      Fetch
      Info
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ pin
      Status:       ○ available
      Marketplace:  gits
      Version:      1.0.0
      Components: Skills
      Install
      ❯ Info
      ✓ Fetched pin.
      """

  Scenario: Fetching for one of two scopes names the scope
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the user scope
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope user"
    Given the config and installation record bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+S" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◌ ghp (remote)  @gits  [project]
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      ❯ Install
      Fetch
      Info
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Fetch · ghp
      ❯ Scope: (x) Project (this repository)  ( ) User (all projects)
      Fetch
      """
    When the user presses "End Enter" in the plugin browser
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
      ✓ Fetched ghp in Project scope.
      """
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: A fetch keeps the search and the filters
    Given the git repository "lint" holds these plugins:
      | name | version | path |
      | lint | 1.0.0   |      |
    Given the git repository "lint-more" holds these plugins:
      | name      | version | path |
      | lint-more | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name      | source kind | repository | pinned |
      | lint      | github      | lint       | false  |
      | lint-more | github      | lint-more  | false  |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+F Down Space Down Down Space End Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      [ ] Installed
      [ ] Available
      [ ] Unavailable
      [ ] Partial
      [x] Remote
      Marketplaces
      Select all marketplaces
      Clear marketplace selection
      [x] gits [project]
      ❯ [ ] tools [project]
      """
    When the user presses "Escape" in the plugin browser
    When the user types "lin" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◌ lint (remote)  @gits  [project]
      ◌ lint-more (remote)  @gits  [project]
      1\u20132 of 2
      """
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ○ available
      Marketplace:  gits
      Version:      1.0.0
      Components: Skills
      Install
      ❯ Fetch
      Info
      ✓ Fetched lint.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◌ lint-more (remote)  @gits  [project]
      1\u20131 of 1
      """
    Then the search field keeps "lin"
    When the user presses "Ctrl+F Down Space" in the plugin browser
    Then the plugin browser marks the row "[x] Available"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ lint (available)  @gits  [project]
      ❯ ◌ lint-more (remote)  @gits  [project]
      1\u20132 of 2
      """

  Scenario: A failed fetch keeps the version that was there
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
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
    Given the config and installation record bytes of the project scope are remembered
    Given the git host answers 404 for the plugin "ghp"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Down Enter" in the plugin browser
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
      ⊘ Fetch failed for ghp: source missing. See Messages.
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ ghp@gits [project]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Fetch failed for ghp: source missing.
      404 on https://{git host}/acme/ghp.git
      git ls-remote failed: repository-not-found, exit code 128
      git printed: fatal: repository 'https://{git host}/acme/ghp.git/' not found
      fetched https://{git host}/acme/ghp.git
      Scope: [project]
      /claude:plugin fetch ghp@gits --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      """
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: A marker that the user moved stays there when the fetch ends
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host answers 404 for the plugin "ghp"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Down Enter" in the plugin browser
    When the git host serves the plugin "ghp" again
    When the git host holds the response body for the plugin "ghp"
    When the user presses "Enter" while the browser works and sees "Fetching ghp…   Cancel ^X"
    When the user presses "Down" while the browser works and sees "❯ Info"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    Then the plugin browser waits until it says "⊘ Fetch canceled for ghp. See Messages."
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      Install
      Fetch
      ❯ Info
      ⊘ Fetch canceled for ghp. See Messages.
      """
    When the user presses "Escape Right Right Right Enter Down" in the plugin browser
    When the user presses "Enter", which reads the lists and then says "Fetching ghp…   Cancel ^X"
    When the user presses "Down" while the browser works and sees "❯ ⊘ Fetch failed for ghp: source missing.  [project]"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    Then the plugin browser waits until it says "⊘ Fetch canceled for ghp. See Messages."
    Then the plugin browser shows these rows:
      """
      ⊘ Fetch canceled for ghp.  [project]
      /claude:plugin fetch ghp@gits --scope project
      ⊘ Fetch canceled for ghp.  [project]
      /claude:plugin fetch ghp@gits --scope project
      ❯ ⊘ Fetch failed for ghp: source missing.  [project]
      /claude:plugin fetch ghp@gits --scope project
      ⊘ Fetch canceled for ghp. See Messages.
      1\u20133 of 3
      """

  Scenario: Info that opened during a fetch shows what the fetch got
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Down" in the plugin browser
    When the user presses "Enter" while the read of the plugin is pending
    When the user presses "Down" while the browser works and sees "❯ Info"
    When the user presses "Enter" while the browser works and sees "Compatibility unknown until the source is fetched."
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◌ ghp@tools [project]
      Version: unknown
      Status: remote
      No description provided.
      Compatibility unknown until the source is fetched.
      Closing cancels the fetch.
      Fetching ghp…   Cancel ^X
      """
    When the pending browser read finishes
    Then the open page of the plugin browser gets the row "Skills · supported"
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ ghp@tools [project]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      ✓ Fetched ghp.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      Install
      Fetch
      ❯ Info
      """

  Scenario: Closing a browser leaves the fetch of the one below it running
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds the response body for the plugin "ghp"
    Given pi runs with the scripted model
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                    |
      |       | bash | {"command": "until [ -e tool-may-end ]; do sleep 0.1; done"} |
      | Done. |      |                                                              |
    Given the user starts the prompt "Wait for the file" in pi's terminal, whose tool keeps running
    When the user runs "/claude:plugin browse", and its first read of the project scope is pending
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Down" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Fetching ghp…   Cancel ^X"
    Then the git host is holding a request for "ghp"
    When the pending read finishes, and a browser opens on "❯ ◌ ghp (remote)  @gits  [project]"
    Then the browser says "Fetching ghp…   Cancel ^X" above its hints
    When the user presses "Ctrl+C" while the browser works and sees "❯ Fetch"
    Then the browser says "Fetching ghp…   Cancel ^X" above its hints
    Then the git host is holding a request for "ghp"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    Then the git host sees the request for "ghp" end early
    Then the plugin browser waits until it says "⊘ Fetch canceled for ghp. See Messages."
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      Install
      ❯ Fetch
      Info
      ⊘ Fetch canceled for ghp. See Messages.
      """
    Then the tab strip names "Messages (1)"
    When the user presses "Escape Escape" in the plugin browser
    When the tool of the running prompt ends

  Scenario: A fetch after the marketplace is gone names the plugin and the reason
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Down" in the plugin browser
    When the user has run "/claude:plugin marketplace remove gits --scope project"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      ⊘ Fetch failed for ghp: its marketplace does not offer it now.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
