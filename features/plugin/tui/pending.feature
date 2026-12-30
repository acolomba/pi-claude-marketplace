Feature: Plugin TUI pending

  Pending compares the declarations in each scope with its installed plugins.
  The scenarios use local marketplaces and separate files for Project and User.

  Scenario: Pending ignores Browse marks and remembers its scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+S Space Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply all pending changes
      Disable app@tools (Local) [project]
      Disable app@tools (Base) [user]
      """
    When the user presses "Ctrl+S Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ [x] ○ lint (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Local) [project]
      """
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending is empty without an Apply action
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """
    When the user presses "Enter" in the plugin browser, which changes nothing
    Then the git host receives no request

  Scenario: Apply runs only the displayed scopes and refreshes the plan in sequence
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given the config and installation record bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right Ctrl+S" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Local) [project]
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes in Project scope.
      ❯ Reload now
      Activate applied changes in Pi
      ✓ Applied the changes of Project scope. Reload to activate.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the config and installation record bytes of the user scope are unchanged
    When the user presses "Ctrl+S" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Apply User changes
      Disable app@tools (Base) [user]
      ❯ Reload now
      Activate applied changes in Pi
      Changes applied. Reload now ^R
      """
    When the user presses "Right Right Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes in User scope.
      ❯ Reload now
      Activate applied changes in Pi
      ✓ Applied the changes of User scope. Reload to activate.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        | enabled |
      | app@tools | false   |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id        | enabled |
      | app@tools | false   |

  Scenario: Apply runs only the displayed scopes and refreshes the plan for both scopes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply all pending changes
      Disable app@tools (Local) [project]
      Disable app@tools (Base) [user]
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes.
      ❯ Reload now
      Activate applied changes in Pi
      ✓ Applied the changes of both scopes. Reload to activate.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |

  Scenario: Apply runs only the displayed scopes and refreshes the plan for one scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply User changes
      Disable app@tools (Base) [user]
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes.
      ❯ Reload now
      Activate applied changes in Pi
      ✓ Applied the changes of User scope. Reload to activate.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Pending rows never select changes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | lint   | true    |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    When the user clicks "Install lint@tools" in the plugin browser, which changes nothing
    When the user presses "Space" in the plugin browser, which changes nothing
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Install lint@tools [project]
      Uninstall app@tools [project]
      """
    Then both scopes' declarations and staged files are unchanged
