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

  Scenario: Pending scrolls a complete inert plan on one page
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
      | tools       | app    | false   |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    When the user types "x" in the plugin browser, which changes nothing
    When the user presses "Space" in the plugin browser, which changes nothing
    When the user turns the wheel down over the plugin browser, which changes nothing
    When the user clicks "Install lint@tools" in the plugin browser, which changes nothing
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Install lint@tools [project]
      Disable app@tools (Base) [project]
      """
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending scrolls a complete inert plan across pages
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers 40 numbered plugins
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib-40@tools --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | lib-01 | true    |
      | tools       | lib-02 | true    |
      | tools       | lib-03 | true    |
      | tools       | lib-04 | true    |
      | tools       | lib-05 | true    |
      | tools       | lib-06 | true    |
      | tools       | lib-07 | true    |
      | tools       | lib-08 | true    |
      | tools       | lib-09 | true    |
      | tools       | lib-10 | true    |
      | tools       | lib-11 | true    |
      | tools       | lib-12 | true    |
      | tools       | lib-13 | true    |
      | tools       | lib-14 | true    |
      | tools       | lib-15 | true    |
      | tools       | lib-16 | true    |
      | tools       | lib-17 | true    |
      | tools       | lib-18 | true    |
      | tools       | lib-19 | true    |
      | tools       | lib-20 | true    |
      | tools       | lib-21 | true    |
      | tools       | lib-22 | true    |
      | tools       | lib-23 | true    |
      | tools       | lib-24 | true    |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Right Right Right" in the plugin browser
    Then the list shows the range "1\u201312 of 26"
    When the user presses "Down" in the plugin browser
    Then the list shows the range "2\u201313 of 26"
    When the user turns the wheel down over the plugin browser
    Then the list shows the range "3\u201314 of 26"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "15\u201326 of 26"
    When the user drags the scrollbar thumb to the start
    Then the list shows the range "1\u201312 of 26"
    When the user drags the scrollbar thumb to the end
    Then the list shows the range "15\u201326 of 26"
    When the user clicks "Uninstall lib-40@tools" in the plugin browser, which changes nothing
    When the user presses "PgUp Up" in the plugin browser
    Then the list shows the range "2\u201313 of 26"
    When the user resizes pi's terminal to 100 columns and 40 rows
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Install lib-01@tools [project]
      Install lib-02@tools [project]
      Install lib-03@tools [project]
      Install lib-04@tools [project]
      Install lib-05@tools [project]
      Install lib-06@tools [project]
      Install lib-07@tools [project]
      Install lib-08@tools [project]
      Install lib-09@tools [project]
      Install lib-10@tools [project]
      Install lib-11@tools [project]
      Install lib-12@tools [project]
      Install lib-13@tools [project]
      Install lib-14@tools [project]
      Install lib-15@tools [project]
      Install lib-16@tools [project]
      Install lib-17@tools [project]
      Install lib-18@tools [project]
      Install lib-19@tools [project]
      Install lib-20@tools [project]
      Install lib-21@tools [project]
      Install lib-22@tools [project]
      Install lib-23@tools [project]
      Install lib-24@tools [project]
      Uninstall lib-40@tools [project]
      """
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending explains a blocked plan without Apply for a held move
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 2.0.0   |              |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Skipped lib@tools (dependents constrain) [project]
      """
    When the user presses "Enter" in the plugin browser, which changes nothing
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending explains a blocked plan without Apply for a missing base file
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has deleted the config files of the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Failed marketplace claude-plugins.json (not found) [project]
      Failed claude-plugins.json@claude-plugins.json (not found) [project]
      """
    When the user presses "Enter" in the plugin browser, which changes nothing
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending explains a blocked plan without Apply for an invalid layer
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the project file "claude-plugins.local.json" becomes unreadable
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Failed marketplace claude-plugins.local.json (invalid manifest) [project]
      Failed claude-plugins.local.json@claude-plugins.local.json (invalid manifest) [project]
      """
    When the user presses "Enter" in the plugin browser, which changes nothing
    When the user repairs the unreadable configuration
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending explains a blocked plan without Apply for an unreadable record
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the project file "pi-claude-marketplace/state.json" becomes unreadable
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Failed marketplace state.json (unparseable) [project]
      """
    When the user presses "Enter" in the plugin browser, which changes nothing
    When the user repairs the unreadable configuration
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending explains a blocked plan without Apply for a retained workflow
    Given a retained workflow in the project scope has one displaced envelope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 160 columns wide
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      retained workflow staging: retained (1 envelope) under the workflows staging directory [project]
      """
    When the user presses "Enter" in the plugin browser, which changes nothing
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending keeps diagnostics beside actionable work in Project
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given the marketplace "tools" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user file "claude-plugins.local.json" becomes unreadable
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Base) [project]
      Failed marketplace claude-plugins.local.json (invalid manifest) [user]
      Failed claude-plugins.local.json@claude-plugins.local.json (invalid manifest) [user]
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Failed marketplace claude-plugins.local.json (invalid manifest) [user]
      Failed claude-plugins.local.json@claude-plugins.local.json (invalid manifest) [user]
      ❯ Reload now
      Activate applied changes in Pi
      ✓ Applied the changes of Project scope. Reload to activate. Could not refresh the browser. Close it and try again.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    When the user repairs the unreadable configuration
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: Pending keeps diagnostics beside actionable work in User
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given the marketplace "tools" is added to the project scope
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the project file "claude-plugins.local.json" becomes unreadable
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply User changes
      Failed marketplace claude-plugins.local.json (invalid manifest) [project]
      Failed claude-plugins.local.json@claude-plugins.local.json (invalid manifest) [project]
      Disable app@tools (Base) [user]
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Failed marketplace claude-plugins.local.json (invalid manifest) [project]
      Failed claude-plugins.local.json@claude-plugins.local.json (invalid manifest) [project]
      ❯ Reload now
      Activate applied changes in Pi
      ✓ Applied the changes of User scope. Reload to activate. Could not refresh the browser. Close it and try again.
      Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    When the user repairs the unreadable configuration
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Pending includes marketplace changes without plugin rows for an addition
    Given the marketplace "tools" is published as a dir source
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Add marketplace tools [project]
      """
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Pending includes marketplace changes without plugin rows for a removal
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with this text:
      """
      {}
      """
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Remove marketplace tools [project]
      """
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request
