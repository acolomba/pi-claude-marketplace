Feature: Plugin TUI browse

  Browse shows the offers available in each scope and keeps other catalogs usable
  when one cannot load. Local marketplaces supply the offers in an isolated Pi session.

  Scenario: Both commands keep an empty browser open
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    Then the plugin browser shows these controls:
      """
      ❯ Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    Then the plugin browser shows these hints:
      """
      Enter select
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these controls:
      """
      ❯ Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    Then the plugin browser shows these hints:
      """
      Enter select
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: Both commands show the same local offers
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0 |
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [user]
      ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [user]
      ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request

  Scenario: An empty marketplace offers no install action
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins in your marketplaces. Add a marketplace, or update the ones you have.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: An unreadable catalog leaves the other offers usable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0 |
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the marketplace "broken" is published as a dir source
    Given the marketplace "broken" is added to the user scope
    Given the manifest of the marketplace "broken" is no longer valid json
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [project]
      ⊘ Cannot read broken [user].
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ○ available
      Marketplace:  extras
      Version:      2.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      ⊘ Cannot read broken [user].
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: Browse separates addable plugins from installed and unavailable records
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name  | version |
      | lint  | 2.0.0   |
      | fmt   | 1.0.0   |
      | ghost | 3.0.0   |
      | gamma | 1.0.0 |
    Given the published plugin "gamma" of the marketplace "extras" has an output style
    Given the marketplace "extras" publishes this manifest:
      """
      {
        "name": "extras",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "lint", "source": "./plugins/lint", "version": "2.0.0" },
          { "name": "fmt", "source": "./plugins/fmt", "version": "1.0.0" },
          { "name": "gamma", "source": "./plugins/gamma", "version": "1.0.0" },
          { "name": "remote", "source": { "source": "github", "repo": "example/remote" } },
          { "name": "ghost", "source": "./plugins/ghost" }
        ]
      }
      """
    Given the marketplace "extras" is added to the project scope
    Given the marketplace "extras" no longer holds the files of the plugin "ghost"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "broken" is published as a dir source
    Given the marketplace "broken" is added to the user scope
    Given the user has run "/claude:plugin install fmt@extras --scope project"
    Given the manifest of the marketplace "broken" is no longer valid json
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal, 240 columns wide
    Then the plugin picker terminal is 240 columns by 40 rows
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [user]
      ⊖ gamma (partially-available)  @extras  [project]
      ○ lint (available)  @extras  [project]
      ◌ remote (remote)  @extras  [project]
      ⊘ Cannot read broken [user].
      1\u20134 of 4
      """
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ fmt
      Status:       ● installed
      Marketplace:  extras
      Scope:        project
      Version:      1.0.0
      Components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ broken [user]
      {home}/marketplaces/broken
      extras [project]
      5 available • 1 installed -- {home}/marketplaces/extras
      tools [user]
      1 available -- {home}/marketplaces/tools
      1\u20133 of 3
      """
    When the user presses "Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ extras [project]
      ❯ ● fmt (installed)  [project]
      ⊖ gamma (partially-available)  [project]
      ⊘ ghost (unavailable)  [project]
      ○ lint (available)  [project]
      ◌ remote (remote)  [project]
      1\u20135 of 5
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: A shared marketplace keeps each scope's installation and availability
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 2.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      ● lint (installed)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in Project scope
      Info
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in User scope
      Info
      """
    When the user presses "Escape Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   lint
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ● lint (installed)  [project]
      1\u20132 of 2
      """
    When the user presses "Escape Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      ❯ ● app (installed)  [user]
      ○ lint (available)  [user]
      1\u20132 of 2
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request
