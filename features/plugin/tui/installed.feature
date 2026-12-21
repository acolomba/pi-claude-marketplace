Feature: Plugin TUI installed

  Installed keeps records distinct by marketplace and scope when names coincide.
  Local installations let the user inspect, enable and disable the chosen record.

  Scenario: Installed keeps equal names from different marketplaces distinct
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | app | 2.0.0 |
    Given the marketplace "extras" is added to the project scope
    Given the marketplace "extras" gives its app skill a distinct directory
    Given the published plugin "app" of the marketplace "extras" has the skill "extras-skill" with this skill file:
      """
      ---
      name: extras-skill
      description: A separate skill.
      ---
      App.
      """
    Given the user has run "/claude:plugin install app@extras --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @extras  [project]
      ● app (installed)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  extras
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Info
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Info
      """
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Installed keeps the same plugin in two scopes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ◍ app (disabled)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@tools [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Installed components: Skills
      ❯ Enable plugin
      Uninstall
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◍ app@tools [user]
      Version: 1.0.0
      Status: disabled
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The installed detail keeps its scoped actions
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
    Given the user has run "/claude:plugin disable app@tools --scope user"
    Given the user has run "/claude:plugin install lint@extras --scope project"
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Installed components: Skills
      ❯ Enable plugin
      Uninstall
      Install in Project scope
      Info
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ● installed
      Marketplace:  extras
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Info
      """
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Changing an installed plugin acts on its own record
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Enable plugin
      Uninstall
      Info
      ✓ Disabled app in Project scope.
      Run /reload after closing.
      """
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | false |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Info
      ✓ Enabled app in Project scope.
      Run /reload after closing.
      """
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Space changes only the selected installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ● app (installed)  @tools  [user]
      ✓ Disabled app in Project scope.
      1\u20132 of 2   Run /reload after closing.
      """
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | false |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      ✓ Enabled app in Project scope.
      1\u20132 of 2   Run /reload after closing.
      """
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
