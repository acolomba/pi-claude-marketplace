Feature: Plugin TUI uninstall

  Removing a plugin affects only the confirmed installation. Cancelling preserves it.
  Isolated Pi sessions use a local plugin across scopes and configurations.

  Scenario: Removing a required plugin names its dependents
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | lib  | 1.0.0   | app          |
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Still needed by:
      lib@tools
      The next /claude:plugin apply installs app again for them. If it cannot, it disables them.
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lib (installed)  @tools  [project]
      ✓ Uninstalled app. Still needed by lib@tools.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | lib@tools |
    Then the staged project skill of "lib" is unchanged
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: Leaving the removal question preserves the installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [x] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Removing one installed plugin leaves its other scope intact
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      ✓ Uninstalled app from Project scope.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    Then the installation record of the project scope holds no plugins

  Scenario: Removing a plugin leaves its unused dependency installed as promised
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
    When the user presses "Right Enter End Up Enter Down Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Leave unused dependency installations in place.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [ ] Prune unused dependencies
      ❯ Uninstall
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Enter Right Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      ● lib (installed)  @tools  [project]
      ● lib (installed)  @tools  [user]
      ✓ Uninstalled app from Project scope.
      1\u20133 of 3   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the staged skills directory of the project scope holds these files:
      | file               | text |
      | lib-skill/         |      |
      | lib-skill/SKILL.md | ---\nname: lib-skill\ndescription: A skill of lib 1.0.0.\npi-claude-marketplace: {"names":["lib:lib-skill","lib-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/lib","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/tools/lib"}\n---\n\nVersion 1.0.0.\n |
    Then the config and installation record bytes of the user scope are unchanged
    Then the user scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
      | skill | lib-skill |

  Scenario: Keep data and Prune are offered where a plugin really goes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      [x] Prune unused dependencies
      Uninstall
      """
    When the user presses "Space Down Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [x] Keep data
      ❯ [ ] Prune unused dependencies
      Uninstall
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Keep saved plugin data.
      Will uninstall:
      app@tools
      Leave unused dependency installations in place.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [x] Keep data
      [ ] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario Outline: Uninstall deletes or keeps the saved data as chosen
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter <keys> Enter Right Enter" in the plugin browser
    Then the browser reports "<result>" and "No plugins installed." with reload
    Then the installation record of the project scope holds no plugins
    Then the uninstall has <fate> the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then the uninstall has <fate> the file "notes.txt" with the text "Notes of lib" of "lib@tools" in the project scope

    Examples:
      | keys      | fate    | result                                           |
      | End       | deleted | ✓ Uninstalled app. Pruned: lib@tools.            |
      | Space End | kept    | ✓ Uninstalled app. Pruned: lib@tools. Data kept. |

  Scenario: Without inverse styling Cancel stays visible before Enter
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the user scope holds the file "notes.txt" with the text "User notes"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Project notes"
    Given both scopes' declarations and staged files are remembered
    Given pi traces plugin picker file operations
    Given the terminal has inverse styling disabled
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.local.json" file of the user scope does not exist
    Then the "claude-plugins.local.json" file of the project scope does not exist
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      [x] Prune unused dependencies
      Uninstall
      """
    When the user presses "End Enter" in the plugin browser
    Then the removal question shows these rows above the choices:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      """
    Then the removal question marks "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question marks "Uninstall"
    When the user presses "Left" in the plugin browser
    Then the removal question marks "Cancel"
    When the user starts tracing the confirmation
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [x] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then both scopes' declarations and staged files are unchanged
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text          |
      | notes.txt | Project notes |
    Then the data directory of "app@tools" in the user scope holds these files:
      | file      | text       |
      | notes.txt | User notes |
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 0 times during confirmation

  Scenario: Without inverse styling Uninstall becomes visible before removal
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the user scope holds the file "notes.txt" with the text "User notes"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Project notes"
    Given both scopes' declarations and staged files are remembered
    Given pi traces plugin picker file operations
    Given the terminal has inverse styling disabled
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.local.json" file of the user scope does not exist
    Then the "claude-plugins.local.json" file of the project scope does not exist
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      [x] Prune unused dependencies
      Uninstall
      """
    When the user presses "End Enter" in the plugin browser
    Then the removal question shows these rows above the choices:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      """
    Then the removal question marks "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question marks "Uninstall"
    When the user starts tracing the confirmation
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      ✓ Uninstalled app from Project scope.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then only the project installation of "app@tools" and its base declaration and skill are removed
    Then the uninstall has removed the data directory of "app@tools" from the project scope
    Then the data directory of "app@tools" in the user scope holds these files:
      | file      | text       |
      | notes.txt | User notes |
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 3 times during confirmation
    When the user runs "/claude:plugin list --installed"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope | version |
      | tools            | user              | app@tools | app  | installed |         | user  | 1.0.0   |

  Scenario: Left keeps Cancel selected at the removal question
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Left" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [x] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |

  Scenario: Removing Base keeps the Local installation
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | later  | false   |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | other  | true    |
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Right Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      Uninstall
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Remove only this declaration. The other configuration still declares this plugin; its installation and saved
      data remain. Pruning is skipped.
      Will retain:
      app@tools
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user starts tracing the confirmation
    When the user presses "Right Enter" in the plugin browser
    Then only the project "Base" declaration of "app@tools" changes to removed
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the staged project skill of "app" is unchanged
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project (Local)
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      ❯ Uninstall
      Info
      ⊘ app stays installed: uninstall it from Local too.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: Removing Local keeps the Base installation
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | later  | false   |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | other  | true    |
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Right Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      Uninstall
      """
    When the user presses "Right End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Local · app
      Applies to this repository. User installations are unchanged.
      Remove only this declaration. The other configuration still declares this plugin; its installation and saved
      data remain. Pruning is skipped.
      Will retain:
      app@tools
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user starts tracing the confirmation
    When the user presses "Right Enter" in the plugin browser
    Then only the project "Local" declaration of "app@tools" changes to removed
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the staged project skill of "app" is unchanged
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      ❯ Uninstall
      Info
      ⊘ app stays installed: uninstall it from Base too.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: Repeated arrows select a fixed removal choice
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Uninstall"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Uninstall"
    When the user presses "Left" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Left" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [x] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |

  Scenario: Tab alternates between the removal choices
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Tab" in the plugin browser
    Then the removal question highlights "Uninstall"
    When the user presses "Tab" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [x] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |

  Scenario: Shift Tab alternates between the removal choices
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Shift+Tab" in the plugin browser
    Then the removal question highlights "Uninstall"
    When the user presses "Shift+Tab" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [x] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |

  Scenario: Cancelling a layered removal keeps both declarations
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      Uninstall
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Remove only this declaration. The other configuration still declares this plugin; its installation and saved
      data remain. Pruning is skipped.
      Will retain:
      app@tools
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |

  Scenario: Uninstall stops when another session removes the retaining layer
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      Uninstall
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Remove only this declaration. The other configuration still declares this plugin; its installation and saved
      data remain. Pruning is skipped.
      Will retain:
      app@tools
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user has run "/claude:plugin uninstall app@tools --scope project --local", which warned
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.local.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    Then the staged project skill of "app" is unchanged
    When both scopes' declarations and staged files are remembered
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Uninstall preview changed." and "Review it again." without reload
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      ⊘ Uninstall preview changed. Review it again. See Messages.
      """
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [x] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |

  Scenario: Uninstall stops when another session adds a retaining layer
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      [x] Prune unused dependencies
      Uninstall
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user has run "/claude:plugin install app@tools --scope project --local"
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    Then the staged project skill of "app" is unchanged
    When both scopes' declarations and staged files are remembered
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Uninstall preview changed." and "Review it again." without reload
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Remove only this declaration. The other configuration still declares this plugin; its installation and saved
      data remain. Pruning is skipped.
      Will retain:
      app@tools
      Cancel    Uninstall
      ⊘ Uninstall preview changed. Review it again. See Messages.
      """
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ Uninstall
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |

  Scenario: The question names every plugin that goes and every plugin that still needs it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   | core         |
      | core | 1.0.0   |              |
      | old  | 1.0.0   |              |
      | gone | 1.0.0   | old          |
      | top  | 1.0.0   | app          |
      | off  | 1.0.0   | app          |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install gone@tools --scope project"
    Given the user has run "/claude:plugin uninstall gone@tools --scope project"
    Given the user has run "/claude:plugin install off@tools --scope project"
    Given the user has run "/claude:plugin disable off@tools --scope project"
    Given the user has run "/claude:plugin install top@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data, also of the unused dependencies.
      Will uninstall:
      app@tools
      core@tools (unused dependency)
      lib@tools (unused dependency)
      old@tools (unused dependency)
      Still needed by:
      off@tools (disabled)
      top@tools
      The next /claude:plugin apply installs app again for the enabled ones. If it cannot, it disables them.
      Enabling a disabled one fails until app is installed again.
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ off (disabled)  @tools  [project]
      ● top (installed)  @tools  [project]
      ✓ Uninstalled app. Pruned: core@tools, lib@tools, old@tools. Still needed by top@tools.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | off@tools | 1.0.0   | false   |
      | top@tools | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A removal that would take more than the question named asks again
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name  | version | dependencies |
      | app   | 1.0.0   | lib          |
      | other | 1.0.0   | lib          |
      | lib   | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install other@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    When the user has run "/claude:plugin uninstall other@tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data, also of the unused dependencies.
      Will uninstall:
      app@tools
      lib@tools (unused dependency)
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      ⊘ Uninstall preview changed. Review it again. See Messages.
      """
    Then the removal question highlights "Cancel"
    Then both scopes' declarations and staged files are unchanged
    Then the uninstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then the uninstall has kept the file "notes.txt" with the text "Notes of lib" of "lib@tools" in the project scope
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "✓ Uninstalled app. Pruned: lib@tools." and "No plugins installed." with reload
    Then the installation record of the project scope holds no plugins
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A removal that takes less than the question named goes on
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name  | version | dependencies |
      | app   | 1.0.0   | lib          |
      | other | 1.0.0   | lib          |
      | lib   | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data, also of the unused dependencies.
      Will uninstall:
      app@tools
      lib@tools (unused dependency)
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    When the user has run "/claude:plugin install other@tools --scope project"
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lib (installed)  @tools  [project]
      ● other (installed)  @tools  [project]
      ✓ Uninstalled app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id          | version | enabled |
      | lib@tools   | 1.0.0   | true    |
      | other@tools | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A dependency that another plugin needs cannot go on its own
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | top  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install top@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall lib?
      Project / Base · lib
      Applies to this repository. User installations are unchanged.
      ⊘ top@tools needs this plugin. Uninstall top@tools first.
      Cancel
      """
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · lib
      Scope: Project (this repository)
      Configuration: Base
      [ ] Keep data
      [x] Prune unused dependencies
      ❯ Uninstall
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A question with one answer names no key that chooses
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | top  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install top@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these hints:
      """

      Enter select · Esc back · ? help
      """
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A plugin that needs a removed one still loads
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | top  | 1.0.0   | app          |
      | off  | 1.0.0   | app          |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install top@tools --scope project"
    Given the user has run "/claude:plugin install off@tools --scope project"
    Given the user has run "/claude:plugin disable off@tools --scope project"
    Given the browser terminal loads the plugin registry probe
    Given the running pi has the skill "app-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ off (disabled)  @tools  [project]
      ● top (installed)  @tools  [project]
      ✓ Uninstalled app. Still needed by top@tools.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ off (disabled)  @tools  [project]
      ● top (installed)  @tools  [project]
      ⊘ Enable failed for off: dependency unsatisfied. See Messages.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | off@tools | 1.0.0   | false   |
      | top@tools | 1.0.0   | true    |
    When the user presses "Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Enable failed for off: dependency unsatisfied.
      Install app@tools first, then enable off@tools.
      Scope: [project]
      /claude:plugin enable off@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "top-skill"
    Then the running pi has no skill "app-skill"
    When the user starts a new pi session
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id        | name | status       | reasons | scope   |
      | tools            | project           | app@tools | app  | will install |         | project |

  Scenario: The question says when nobody can tell which plugins need this one
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins with dependencies:
      | name  | version | dependencies |
      | other | 1.0.0   |              |
    Given the marketplace "spare" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install other@spare --scope project"
    Given the manifest of the marketplace "spare" has become invalid
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      ⊘ Cannot find out which plugins need app@tools: the dependencies of other@spare cannot be read.
      Cancel
      """
    When the user presses "Enter Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: Uninstall names every removed plugin whose saved data may remain
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the project scope
    Given the saved data of "app@tools" in the project scope is read-only
    Given the saved data of "lib@tools" in the project scope is read-only
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 180 columns wide
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the installation record of the project scope holds no plugins
    Then the uninstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then the uninstall has kept the file "notes.txt" with the text "Notes of lib" of "lib@tools" in the project scope
    When the user presses "Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Uninstalled app. Pruned: lib@tools. Saved data may remain for app@tools [project]. Saved data may remain for lib@tools [project].
      Scope: [project]
      /claude:plugin uninstall app@tools --scope project --prune
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: Uninstall asks again for a new dependent
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | one  | 1.0.0   | lib@tools    |
      | two  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "spare" is added to the project scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install one@spare --scope project"
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall lib?
      Project / Base · lib
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      lib@tools
      Still needed by:
      one@spare
      The next /claude:plugin apply installs lib again for them. If it cannot, it disables them.
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user has run "/claude:plugin install two@spare --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall lib?
      Project / Base · lib
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      lib@tools
      Still needed by:
      one@spare
      two@spare
      The next /claude:plugin apply installs lib again for them. If it cannot, it disables them.
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      ⊘ Uninstall preview changed. Review it again. See Messages.
      """
    Then the removal question highlights "Cancel"
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Enter" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    Then the uninstall has kept the file "notes.txt" with the text "Notes of lib" of "lib@tools" in the project scope
    When the user presses "Enter Right Enter" in the plugin browser
    Then the browser reports "✓ Uninstalled lib." and "Still needed by one@spare, two@spare." with reload
    Then the uninstall has removed the data directory of "lib@tools" from the project scope
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | one@spare | 1.0.0   | true    |
      | two@spare | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
