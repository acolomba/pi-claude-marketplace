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
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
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
