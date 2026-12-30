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

  Scenario: Apply waits until the browser displays the selected scope
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope user and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | spare | {home}/marketplaces/spare | false      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "spare" is published as a dir source
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    # Send Ctrl+S and Enter together before Pi draws the Project plan.
    When the user types "\u0013\u000d" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Add marketplace tools [project]
      """
    When the user presses "Enter" in the plugin browser
    Then the installation record of the project scope holds the marketplace "tools" from its local directory
    Then the user scope holds no marketplace record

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
    Then the plugin browser shows these hints:
      """
      ↑ ↓ scroll · Enter apply
      PgUp/Dn · ←→ tabs · Esc close · ? help
      """
    When the user presses "Down" in the plugin browser
    Then the list shows the range "2\u201313 of 26"
    Then the plugin browser shows these hints:
      """
      ↑↓ scroll · Home/End
      PgUp/Dn · ←→ tabs · Esc close · ? help
      """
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

  Scenario: Apply stops when a disable moves from Base to Local
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given a config in scope project and layer local, with this text:
      """
      {"marketplaces":{"tools":{"source":"{home}/marketplaces/tools"}},"plugins":{"app@tools":{}}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Base) [project]
      """
    When a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    When the user presses "Enter" in the plugin browser
    Then the browser reports "The plan changed. Review it before applying." and "Disable app@tools (Local) [project]" without reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |

  Scenario: Apply stops for a changed destructive plan after an extra disable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
      | tools       | lint   | true    |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Base) [project]
      """
    When a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
      | tools       | lint   | false   |
    When the user presses "Enter" in the plugin browser
    Then the browser reports "The plan changed. Review it before applying." and "Disable lint@tools (Base) [project]" without reload
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | lint@tools | 1.0.0   | true    |
    When the user presses "Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | false   |
      | lint@tools | 1.0.0   | false   |

  Scenario: Apply stops for a changed destructive plan after a swapped target
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
      | tools       | lint   | true    |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Base) [project]
      """
    When a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | lint   | false   |
    When the user presses "Enter" in the plugin browser
    Then the browser reports "The plan changed. Review it before applying." and "Disable lint@tools (Base) [project]" without reload
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | lint@tools | 1.0.0   | true    |
    When the user presses "Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | lint@tools | 1.0.0   | false   |

  Scenario: Apply stops for a changed destructive plan in another scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Base) [project]
      """
    When a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Applied the changes of Project scope." and "❯ Apply User changes" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Apply preserves a completed scope after a failure
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer base, with these plugins:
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
      Disable app@tools (Base) [project]
      Disable app@tools (Base) [user]
      """
    When another process holds the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    Then the browser reports "lock held" and "❯ Apply User changes" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the other process releases the state lock of the user scope
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Disabled app@tools" and "lock held" with reload

  Scenario: Apply keeps a matching version and converges an eligible move
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 2.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Update lint@tools 1.0.0 → 2.0.0 [project]
      """
    When the user presses "Enter" in the plugin browser
    Then the staged project skill of "app" is unchanged
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | lint@tools | 2.0.0   | true    |
    Then the browser reports "Applied the changes of Project scope." and "No pending changes." with reload
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |

  Scenario: Apply changes no activation for a marketplace alone
    Given the marketplace "tools" is published as a dir source
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Add marketplace tools [project]
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      ✓ Applied the changes of Project scope.
      """
    Then the installation record of the project scope holds the marketplace "tools" from its local directory
    When a config in scope project and layer base, with this text:
      """
      {}
      """
    When the user presses "Left Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      ✓ Applied the changes of Project scope.
      """
    Then the project scope holds no marketplace record

  Scenario: Apply closes an open marketplace when it removes the record
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with this text:
      """
      {}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    When the user confirms while the configuration read is pending
    When the user presses "Left" while the browser works and sees "❯ tools [project]"
    When the user presses "Enter" while the browser works and sees "‹ tools [project]"
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    Then the project scope holds no marketplace record

  Scenario: Apply keeps Configure selected on the remaining User installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." }
        }
      }
      """
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given a config in scope project and layer base, with this text:
      """
      {}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    When the user confirms while the configuration read is pending
    When the user presses "Left" while the browser works and sees "❯ tools [project]"
    When the user presses "Left" while the browser works and sees "❯ ◍ app (disabled)  @tools  [project]"
    When the user presses "Enter" while the browser works and sees "‹ app"
    When the user presses "Down" while the browser works and sees "❯ Update now"
    When the user presses "Down" while the browser works and sees "❯ Uninstall"
    When the user presses "Down" while the browser works and sees "❯ Configure options"
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Configure options
      Install in Project scope
      Info
      Changes applied. Reload now ^R
      """
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [user]
      ❯ Mode (mode) · optional, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options return to the browser
    Then the project scope holds no marketplace record

  Scenario: Apply stops for a changed destructive plan with a new marketplace holder
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | one  | 1.0.0   |              |
      | two  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "spare" is added to the project scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install one@spare --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | spare       | one    | true    |
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | spare | {home}/marketplaces/spare | false      |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Remove marketplace tools [project]
      Uninstall lib@tools [project]
      """
    When the user has run "/claude:plugin install two@spare --scope project"
    When a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | spare       | one    | true    |
      | spare       | two    | true    |
    When a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | spare | {home}/marketplaces/spare | false      |
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "The plan changed. Review it before applying." and "❯ Apply Project changes" without reload
    Then the browser reports "two@spare needs lib@tools [project]" and "Uninstall lib@tools [project]" without reload
    Then both scopes' declarations and staged files are unchanged

  Scenario: Apply stops for a changed destructive plan with a new dependent
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | one  | 1.0.0   |              |
      | two  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "spare" is added to the project scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install one@spare --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | spare       | one    | true    |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Uninstall lib@tools [project]
      """
    When the user has run "/claude:plugin install two@spare --scope project"
    When a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | spare       | one    | true    |
      | spare       | two    | true    |
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "The plan changed. Review it before applying." and "❯ Apply Project changes" without reload
    Then the browser reports "two@spare needs lib@tools [project]" and "Uninstall lib@tools [project]" without reload
    Then both scopes' declarations and staged files are unchanged

  Scenario: Apply keeps a matching plugin and installs a required option without opening Configure
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true },
          "host": { "type": "string", "title": "Host", "description": "The host.", "default": "local" }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lint@tools --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | lint   | true    |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Install app@tools [project]
      """
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Applied the changes of Project scope." and "No pending changes." with reload
    When the user presses "Left Left" in the plugin browser
    Then the browser reports "{requires config}" and "app (installed)" with reload
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | lint@tools | 1.0.0   | true    |

  Scenario: Closing during Apply keeps one result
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
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Base) [project]
      """
    When the user confirms while the configuration read is pending
    Then the browser reports "Work continues after close. See Messages." and "Applying pending changes…" without reload
    When the user presses "Enter" while the browser works and sees "Still applying pending changes. Wait for it to finish."
    When the user clicks "Apply Project changes" while the browser works and sees "Still applying pending changes. Wait for it to finish."
    When the user presses "Right" while the browser works and sees "Applying pending changes…"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the pending browser read finishes
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the browser reports "Applied the changes of Project scope." and "Reload to activate." with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |

  @mcp
  Scenario: Pending reload activates the changes once for a new plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the stub mcp server "stub"
    Given the marketplace "tools" is added to the user scope
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply User changes
      Install app@tools [user]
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
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"
    Then the running pi can call the stub mcp server of app
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """

  Scenario: Pending reload activates the changes once after a busy session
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
    Given pi runs with the scripted model
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                    |
      |       | bash | {"command": "until [ -e tool-may-end ]; do sleep 0.1; done"} |
      | Done. |      |                                                              |
    Given the user starts the prompt "Wait for the file" in pi's terminal, whose tool keeps running
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Apply Project changes
      Disable app@tools (Base) [project]
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes.
      ❯ Reload now
      Activate applied changes in Pi
      ✓ Applied the changes of Project scope. Reload to activate.
      Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which pi refuses with this message:
      """
      The session is busy, so plugins were not reloaded. Wait until it is idle, then use Reload now or /reload.
      """
    When the tool of the running prompt ends
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes.
      ❯ Reload now
      Activate applied changes in Pi
      Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """

  Scenario: Apply Retry returns to the unfinished scope for review after a failure
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer base, with these plugins:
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
      Disable app@tools (Base) [project]
      Disable app@tools (Base) [user]
      """
    When another process holds the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    When the other process releases the state lock of the user scope
    When a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser marks the row "Retry"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "❯ Apply User changes" and "Disable app@tools (Base) [user]" with reload
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Applied the changes of User scope." and "No pending changes in User scope." with reload
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |

  Scenario: Apply Retry returns to the unfinished scope for review with newly destructive work
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer base, with these plugins:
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
      Disable app@tools (Base) [project]
      Disable app@tools (Base) [user]
      """
    When another process holds the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    When the other process releases the state lock of the user scope
    When a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
    When a config in scope user and layer base, with this text:
      """
      {}
      """
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser marks the row "Retry"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "❯ Apply User changes" and "Uninstall app@tools [user]" with reload
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Applied the changes of User scope." and "No pending changes in User scope." with reload
    Then the user scope holds no marketplace record
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |

  Scenario: Apply Retry returns to the unfinished scope for review when the work is already done
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given a config in scope project and layer base, with these plugins:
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
      Disable app@tools (Base) [project]
      Disable app@tools (Base) [user]
      """
    When another process holds the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    When the other process releases the state lock of the user scope
    When a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
    When the user has run "/claude:plugin apply --scope user"
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser marks the row "Dismiss message"
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
