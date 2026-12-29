Feature: Marketplace background update

  Pi updates the plugins of autoupdate marketplaces in the background only in a tui session, and
  those of a project only when Pi trusts it. The suite drives a real pseudoterminal and a headless RPC
  negative control in one sandbox, with local marketplaces in place of published ones.

  Scenario: A PTY backed TUI session is interactive and ready inside its sandbox
    When the user starts a tui session
    Then the tui session has an interactive terminal and is ready

  Scenario: The background update leaves a git-source plugin alone while its version stays the same
    Given pi runs with the background update delay "0"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install ghp@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.1.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: app · Run /reload to apply"
    Then the git-source plugin "ghp" installed in the project scope runs revision 1 of its repository

  Scenario: The TUI background update moves the components of a plugin to a new plugin.json name
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the published plugin "demo" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "kit", "version": "1.0.0" }
      """
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: demo · Run /reload to apply"
    When the user reloads pi
    Then the session offers these skills:
      | command               | description            |
      | /skill:kit-demo-skill | A skill of demo 1.0.0. |

  Scenario: The TUI background update refreshes an autoupdate marketplace and updates its plugin
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: demo · Run /reload to apply"
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | id         | name | status    | reasons | scope   | version |
      | tools            | project           | true                           | demo@tools | demo | installed |         | project | 1.10.0  |

  Scenario: The TUI background notice names a plugin once while both updated installs remain
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin install demo@extras --scope user"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate extras --scope user"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: demo · Run /reload to apply"
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | id          | name | status    | reasons | scope   | version |
      | extras           | user              | true                           | demo@extras | demo | installed |         | user    | 1.10.0  |
      | tools            | project           | true                           | demo@tools  | demo | installed |         | project | 1.10.0  |

  Scenario: The TUI combines distinct plugin updates across marketplaces in one notice
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | beta | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install alpha@tools --scope project"
    Given the user has run "/claude:plugin install beta@extras --scope user"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate extras --scope user"
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.10.0  |
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | beta | 1.10.0  |
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugins updated: alpha and beta · Run /reload to apply"
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | id          | name  | status    | reasons | scope   | version |
      | extras           | user              | true                           | beta@extras | beta  | installed |         | user    | 1.10.0  |
      | tools            | project           | true                           | alpha@tools | alpha | installed |         | project | 1.10.0  |

  Scenario: The TUI background update moves a git-source dependency to the newest release tag its range admits
    Given pi runs with the background update delay "0"
    Given the git repository "lib" holds these plugins:
      | name | version | path |
      | lib  | 1.0.0   |      |
    Given the git repository "lib" has a revision only the tag "lib--v2.0.0" reaches, holding these plugins:
      | name | version | path |
      | lib  | 2.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^2.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | lib  | url         | lib        | false  |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the git repository "lib" has a revision only the tag "lib--v2.1.0" reaches, holding these plugins:
      | name | version | path |
      | lib  | 2.1.0   |      |
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: lib · Run /reload to apply"
    Then the installation record of the project scope holds these plugins:
      | id        | version                | enabled |
      | app@tools | 1.0.0                  | true    |
      | lib@tools | 2.1.0-{lib revision 3} | true    |

  Scenario: A foreground command cancels a held background git update before dependency settlement
    Given pi runs with the background update delay "0"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | dep  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install ghp@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.1.0   | dep          |
      | dep  | 1.0.0   |              |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the published plugin "app" of the marketplace "tools" has the agent "helper"
    Given the agents directory of the project scope holds the file "pi-claude-marketplace-app-helper.md" with the text "My own helper agent."
    Given the git host holds the response body for the plugin "ghp"
    When the user runs a foreground plugin list while the tui background request is in flight
    Then the foreground plugin list waits for the background git request to stop at the wait cap
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | ghp@tools | 1.0.0   | true    |

  Scenario: A message in an RPC session leaves the plugins of an autoupdate marketplace as they are
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    When the user sends the message "hello"
    Then the session reports no results
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | id         | name | status     | reasons | scope   | version |
      | tools            | project           | true                           | demo@tools | demo | upgradable |         | project | 1.0.0   |

  Scenario: The DISABLE_AUTOUPDATER variable keeps the TUI from updating an autoupdate marketplace
    Given pi runs with the background update delay "0"
    Given the tui session starts with the environment variable "DISABLE_AUTOUPDATER" set to "1"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    When the user sends the message "hello" in the tui session
    Then the tui session reports no notice
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | id         | name | status     | reasons | scope   | version |
      | tools            | project           | true                           | demo@tools | demo | upgradable |         | project | 1.0.0   |

  Scenario: The FORCE_AUTOUPDATE_PLUGINS variable overrides DISABLE_AUTOUPDATER in the TUI
    Given pi runs with the background update delay "0"
    Given the tui session starts with the environment variable "DISABLE_AUTOUPDATER" set to "1"
    Given the tui session starts with the environment variable "FORCE_AUTOUPDATE_PLUGINS" set to "1"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: demo · Run /reload to apply"
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | id         | name | status    | reasons | scope   | version |
      | tools            | project           | true                           | demo@tools | demo | installed |         | project | 1.10.0  |

  Scenario: A readable config layer lets the TUI update an official marketplace
    Given pi runs with the background update delay "0"
    Given the marketplace "claude-plugins-official" is published by the anthropics organization
    Given the marketplace "claude-plugins-official" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "claude-plugins-official" is added to the project scope
    Given the user has run "/claude:plugin install demo@claude-plugins-official --scope project"
    Given the marketplace "claude-plugins-official" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    Given a config in scope project and layer local, with this text:
      """
      { "schemaVersion": 1 }
      """
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: demo · Run /reload to apply"
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name        | marketplace scope | marketplace details autoupdate | id                           | name | status    | reasons | scope   | version |
      | claude-plugins-official | project           | true                           | demo@claude-plugins-official | demo | installed |         | project | 1.10.0  |

  Scenario: An unreadable config layer keeps the TUI from updating even an official marketplace
    Given pi runs with the background update delay "0"
    Given the marketplace "claude-plugins-official" is published by the anthropics organization
    Given the marketplace "claude-plugins-official" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "claude-plugins-official" is added to the project scope
    Given the user has run "/claude:plugin install demo@claude-plugins-official --scope project"
    Given the marketplace "claude-plugins-official" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    Given a config in scope project and layer local, with this text:
      """
      { "schemaVersion": 1,
      """
    When the user sends the message "hello" in the tui session
    Then the tui session reports no notice
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name        | marketplace scope | id                           | name | status    | reasons | scope   | version |
      | claude-plugins-official | project           | demo@claude-plugins-official | demo | installed |         | project | 1.0.0   |
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { "schemaVersion": 1,
      """

  Scenario: A TUI background update whose marketplace refresh the git host refuses logs the reason, the remedy, and git's answer, and shows no notice
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the git host requires the user "alice" with the password "pw-word" for the marketplace "tools"
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_DEBUG" set to "1"
    When the user sends the message "hello" in the tui session
    Then the debug output of the tui session holds this notice:
      """
      [autoupdate] Some operations have failed.

      ⊘ tools [project] (failed)
        ⊘ tools (failed) {authentication required}
          cause: Failed to update marketplace "tools". -> git ls-remote failed: https-auth, exit code 128 -> HTTPS authentication with {git host} failed. Make sure that your git credential helper has a valid credential for {git host}, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds. -> git printed: {git output}
      """
    Then the tui session reports no notice

  Scenario Outline: The <variable> variable set to <value> keeps the TUI from updating an autoupdate marketplace
    Given pi runs with the background update delay "0"
    Given the tui session starts with the environment variable "<variable>" set to "<value>"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    When the user sends the message "hello" in the tui session
    Then the tui session reports no notice
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | id         | name | status     | reasons | scope   | version |
      | tools            | project           | true                           | demo@tools | demo | upgradable |         | project | 1.0.0   |

    Examples:
      | variable                                 | value |
      | DISABLE_UPDATES                          | 1     |
      | CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC | 1     |
      | CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC | 0     |

  Scenario: The auto update setting of a marketplace updates its plugins in the background and leaves those of a marketplace without it
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name   | version |
      | helper | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin install helper@extras --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    Given the marketplace "extras" offers these plugins:
      | name   | version |
      | helper | 1.10.0  |
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: demo · Run /reload to apply"
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | id            | name   | status     | reasons | scope   | version |
      | extras           | project           |                                | helper@extras | helper | upgradable |         | project | 1.0.0   |
      | tools            | project           | true                           | demo@tools    | demo   | installed  |         | project | 1.10.0  |

  Scenario Outline: A user updates a plugin with a command while <variable> is set to 1
    Given pi runs with a scripted model that reasons and inherits these variables:
      | name       | value |
      | <variable> | 1     |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.10.0  |
    When the user runs "/claude:plugin update demo@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons | scope   | from  | to     |
      | tools            | project           | demo@tools | demo | updated |         | project | 1.0.0 | 1.10.0 |

    Examples:
      | variable                                 |
      | DISABLE_AUTOUPDATER                      |
      | DISABLE_UPDATES                          |
      | CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC |

  Scenario: The background update passes over a version whose engines do not fit
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install kit@tools --scope project"
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | kit  | 1.1.0   |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: kit · Run /reload to apply"
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | kit@tools  | 1.1.0   | true    |
      | tool@tools | 1.0.0   | true    |

  Scenario: The background update installs no earlier release of a new dependency
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" tags its current commit "lib--v1.0.0"
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install kit@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 2.0.0   | lib          |
      | kit  | 1.1.0   |              |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: kit · Run /reload to apply"
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | kit@tools | 1.1.0   | true    |

  Scenario: The background update looks for no earlier release
    Given pi runs with the background update delay "0"
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | tool | 1.1.0   |
    Given the marketplace "tools" tags its current commit "tool--v1.1.0"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.1.0   |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: app · Run /reload to apply"
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.1.0   | true    |
      | tool@tools | 1.0.0   | true    |
