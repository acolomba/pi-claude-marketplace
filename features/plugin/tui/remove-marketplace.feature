Feature: Plugin TUI remove marketplace

  A marketplace can be removed from the browser. The question names the
  plugins affected before the user agrees to delete their saved data.

  Scenario: Removing a marketplace asks with Cancel selected and names what goes
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "zeta" is published as a dir source
    Given the marketplace "zeta" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lib@tools --scope user"
    Given the data directory of "app@tools" in the user scope holds the file "notes.txt" with the text "User notes"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  off
      Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      ❯ Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      User / Base · tools
      Applies to all projects using this User installation. Project installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      app@tools
      lib@tools
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  off
      Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      ❯ Remove marketplace
      """
    When the user presses "Enter Right" in the plugin browser
    Then the removal question highlights "Remove"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      0 available -- {home}/marketplaces/spare
      ❯ zeta [user]
      0 available -- {home}/marketplaces/zeta
      ✓ Removed marketplace tools and uninstalled 2 plugins.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Removed marketplace tools and uninstalled 2 plugins.
      Uninstalled app@tools.
      Uninstalled lib@tools.
      Scope: [user]
      /claude:plugin marketplace remove tools --scope user
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the user scope holds no plugin data
    Then the installation record of the user scope holds no plugins
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    |
      | spare | {home}/marketplaces/spare |
      | zeta  | {home}/marketplaces/zeta  |


  Scenario: Removing a marketplace asks again for a new dependent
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
    Given the browser terminal loads the plugin registry probe
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      lib@tools
      Still needed by:
      one@spare
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Plugins that still need them keep loading. The next /claude:plugin apply disables them while tools is missing.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    Then the removal question highlights "Cancel"
    When the user has run "/claude:plugin install two@spare --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      lib@tools
      Still needed by:
      one@spare
      two@spare
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Plugins that still need them keep loading. The next /claude:plugin apply disables them while tools is missing.
      Reload after removal to update the active session.
      Cancel    Remove
      ⊘ Removal preview changed. Review it again. See Messages.
      """
    Then the removal question highlights "Cancel"
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "✓ Removed marketplace tools and uninstalled lib." and "Still needed by one@spare, two@spare." with reload
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "one-skill"
    Then the running pi has the skill "two-skill"
    Then the running pi has no skill "lib-skill"
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade           |
      | severity       | error                               |
      | needs reload   | true                                |
      | summary        | A plugin operation has failed.      |
      | tally label    | Reconcile                           |
      | tally failures | 1                                   |
      | tally warnings | 2                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status   | reasons                | scope   | version | cause chain                                                                                                      | cause truncated | leaks | rollback partial |
      | spare            | project           | one@spare | one  | disabled | dependency unsatisfied | project | 1.0.0   | Install "lib@tools" or uninstall "one@spare"                                                                     | false           |       |                  |
      | spare            | project           | two@spare | two  | disabled | dependency unsatisfied | project | 1.0.0   | Install "lib@tools" or uninstall "two@spare"                                                                     | false           |       |                  |
      | tools            | project           | lib@tools | lib  | failed   | dependency failed      | project |         | Dependency "lib@tools" requires marketplace "tools", which is not added. Run marketplace add <source> to add it. | false           |       |                  |

  Scenario: A declaration whose plugin is still needed cannot be removed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | one  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "spare" is added to the project scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the user has run "/claude:plugin install lib@tools --scope project --local"
    Given the user has run "/claude:plugin install one@spare --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Local · tools
      Applies to this repository. User installations are unchanged.
      ⊘ one@spare needs lib@tools. Uninstall one@spare first.
      Cancel
      """
    Then the plugin browser shows these hints:
      """

      Enter select · Esc back · ? help
      """
    When the user presses "Right Enter Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged


  Scenario: A plugin that another terminal installs meanwhile is not removed unasked
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | app   | 1.0.0   |
      | extra | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      app@tools
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    When the user has run "/claude:plugin install extra@tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Right Enter" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      app@tools
      extra@tools
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      ⊘ Removal preview changed. Review it again. See Messages.
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Removed marketplace tools" and "uninstalled 2 plugins." with reload
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the project scope holds no marketplace record
    Then the project scope holds no plugin data

  Scenario: Two configurations ask which declaration goes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    Given the user has run "/claude:plugin install lib@tools --scope user"
    Given the user has run "/claude:plugin install lib@tools --scope user --local"
    Given the user has run "/claude:plugin install app@tools --scope user --local"
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace · tools
      Scope: User (all projects)
      ❯ Configuration: (x) Base  ( ) Local
      Remove marketplace
      """
    When the user presses "Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      User / Local · tools
      Applies to all projects using this User installation. Project installations are unchanged.
      Remove this marketplace declaration and its plugin declarations from the selected configuration. The other
      configuration retains the marketplace.
      Will uninstall:
      app@tools
      Will retain:
      lib@tools (declared in Base)
      Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   lib
      Autoupdate:  off
      Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      ❯ Remove marketplace
      ✓ Removed marketplace tools from Local and uninstalled app. Base still declares it.
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the base config bytes of the user scope are unchanged
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |
    Then the "claude-plugins.local.json" file of the user scope declares no marketplaces
    Then the "claude-plugins.local.json" file of the user scope declares no plugins

  Scenario: A long removal question keeps Cancel in view
    Given the git repository "zed" holds these plugins:
      | name | version | path |
      | zed  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | lib-01 | 1.0.0   |
      | lib-02 | 1.0.0   |
      | lib-03 | 1.0.0   |
      | lib-04 | 1.0.0   |
      | lib-05 | 1.0.0   |
      | lib-06 | 1.0.0   |
      | lib-07 | 1.0.0   |
      | lib-08 | 1.0.0   |
      | lib-09 | 1.0.0   |
      | lib-10 | 1.0.0   |
      | lib-11 | 1.0.0   |
      | lib-12 | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | zed  | github      | zed        | false  |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib-01@tools --scope project"
    Given the user has run "/claude:plugin install lib-02@tools --scope project"
    Given the user has run "/claude:plugin install lib-03@tools --scope project"
    Given the user has run "/claude:plugin install lib-04@tools --scope project"
    Given the user has run "/claude:plugin install lib-05@tools --scope project"
    Given the user has run "/claude:plugin install lib-06@tools --scope project"
    Given the user has run "/claude:plugin install lib-07@tools --scope project"
    Given the user has run "/claude:plugin install lib-08@tools --scope project"
    Given the user has run "/claude:plugin install lib-09@tools --scope project"
    Given the user has run "/claude:plugin install lib-10@tools --scope project"
    Given the user has run "/claude:plugin install lib-11@tools --scope project"
    Given the user has run "/claude:plugin install lib-12@tools --scope project"
    Given the marketplace "tools" has the stored url source "https://example.test/teams/marketplaces/development-tools/marketplace.json" in the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the plugin picker terminal is 60 columns by 20 rows
    When the user presses "Right Right Enter End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source: https://example.test/teams/marketplaces/developm…
      Available: 13 plugins · Installed: lib-01, lib-02, lib-0…
      Browse plugins (13)
      Info
      Update marketplace
      Update plugins
      Fetch plugins
      Reinstall plugins
      Enable autoupdate
      ❯ Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools                              ↑
      Applies to this repository. User installations are  ┃
      unchanged.                                          ┃
      Remove the final marketplace declaration and its    ┃
      plugin declarations from both Base and Local.       │
      Will uninstall:                                     │
      lib-01@tools                                      │
      lib-02@tools                                      │
      lib-03@tools                                      │
      lib-04@tools                                      ↓
      Cancel    Remove
      1\u201310 of 21
      """
    Then the removal question highlights "Cancel"
    When the user presses "PgDn" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      lib-05@tools                                      ↑
      lib-06@tools                                      │
      lib-07@tools                                      │
      lib-08@tools                                      │
      lib-09@tools                                      │
      lib-10@tools                                      │
      lib-11@tools                                      ┃
      lib-12@tools                                      ┃
      Delete all marketplace data, including plugin data  ┃
      kept with --keep-data. No Keep data option.         ↓
      Cancel    Remove
      11\u201320 of 21
      """
    Then the removal question highlights "Cancel"
    When the user presses "End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      lib-06@tools                                      ↑
      lib-07@tools                                      │
      lib-08@tools                                      │
      lib-09@tools                                      │
      lib-10@tools                                      │
      lib-11@tools                                      │
      lib-12@tools                                      ┃
      Delete all marketplace data, including plugin data  ┃
      kept with --keep-data. No Keep data option.         ┃
      Reload after removal to update the active session.  ↓
      Cancel    Remove
      12\u201321 of 21
      """
    Then the removal question highlights "Cancel"
    When the user presses "Enter Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A removal takes the dependencies that nothing needs any more
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "App data"
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Lib data" to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      app@tools
      lib@tools (unused dependency)
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "✓ Removed marketplace tools and uninstalled 2 plugins." and "No marketplaces. Add one or run Bootstrap." with reload
    Then the plugin browser shows these controls:
      """
      ❯ Add marketplace ^N   Bootstrap ^B
      """
    Then the project scope holds no marketplace record
    Then the project scope holds no plugin data
    Then the "claude-plugins.json" file of the project scope declares no marketplaces
    Then the "claude-plugins.json" file of the project scope declares no plugins

  Scenario: A dependency that another plugin needs keeps its marketplace
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | top  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "spare" is added to the project scope
    Given the user has run "/claude:plugin install top@spare --scope project"
    Given the browser terminal loads the plugin registry probe
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      app@tools
      Will retain:
      lib@tools (needed by top@spare)
      Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "✓ Removed the declaration of tools and uninstalled app." and "It stays listed while top@spare needs lib@tools." with reload
    Then the browser reports "No configuration declares this marketplace." and "❯ Remove marketplace" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |
      | top@spare | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | spare | {home}/marketplaces/spare |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | top@spare |
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      No configuration declares this marketplace. This removes what is left of it.
      ⊘ Nothing to remove: top@spare still needs lib@tools.
      Cancel
      Changes applied. Reload now ^R
      """
    Then the plugin browser shows these hints:
      """

      Enter select · Esc back · ? help
      """
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "‹ tools [project]" and "❯ Remove marketplace" with reload
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the running pi has the skill "lib-skill"
    Then the running pi has the skill "top-skill"
    Then the running pi has no skill "app-skill"

  Scenario: A retained marketplace refreshes its holders after another change
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | one  | 1.0.0   | lib@tools    |
      | two  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "spare" is added to the project scope
    Given the user has run "/claude:plugin install one@spare --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter" in the plugin browser
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Kept because one@spare needs lib@tools." and "❯ Remove marketplace" with reload
    When the user has run "/claude:plugin install two@spare --scope project"
    When the user presses "Home Down Enter" in the plugin browser
    Then the browser reports "Kept because one@spare needs lib@tools." and "Kept because two@spare needs lib@tools." with reload
    When the user presses "Escape Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   lib
      Autoupdate:  off
      No configuration declares this marketplace.
      Kept because one@spare needs lib@tools.
      Kept because two@spare needs lib@tools.
      ❯ Browse plugins (2)
      Info
      Update marketplace
      Update plugins
      Reinstall plugins
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user has run "/claude:plugin uninstall one@spare --scope project"
    When the user presses "Escape Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   lib
      Autoupdate:  off
      No configuration declares this marketplace.
      Kept because two@spare needs lib@tools.
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the manifest of the marketplace "spare" has become invalid
    When the user presses "Escape Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   lib
      Autoupdate:  off
      No configuration declares this marketplace.
      Cannot read the dependencies of two@spare.
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | one  | 1.0.0   | lib@tools    |
      | two  | 1.0.0   | lib@tools    |
    When the user has run "/claude:plugin uninstall two@spare --scope project"
    When the user presses "Escape Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   lib
      Autoupdate:  off
      No configuration declares this marketplace.
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "End Enter" in the plugin browser
    Then the browser reports "lib@tools (unused dependency)" and "Cancel    Remove" with reload
    Then the removal question highlights "Cancel"

  Scenario: A removal that cannot tell who needs what is not offered
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the manifest of the marketplace "tools" has become invalid
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      ⊘ Cannot find out which plugins need them: the dependencies of lib@tools cannot be read.
      Cancel
      """
    When the user presses "Right Enter" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    When the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      app@tools
      lib@tools (unused dependency)
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    Then the removal question highlights "Cancel"

  Scenario: A marketplace whose catalog is broken can still go
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | one  | 1.0.0   |
    Given the marketplace "spare" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install one@spare --scope project"
    Given the manifest of the marketplace "tools" has become invalid
    Given the manifest of the marketplace "spare" has become invalid
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      ⊘ Cannot find out which plugins need them: the dependencies of one@spare cannot be read.
      Cancel
      """
    When the user presses "Right Enter" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    When the marketplace "spare" offers these plugins:
      | name | version |
      | one  | 1.0.0   |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      app@tools
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "✓ Removed marketplace tools and uninstalled app." and "❯ spare [project]" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | one@spare | 1.0.0   | true    |
    When the user presses "Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace spare?
      Project / Base · spare
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      one@spare
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      Changes applied. Reload now ^R
      """
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "✓ Removed marketplace spare and uninstalled one." and "No marketplaces." with reload
    Then the project scope holds no marketplace record
    Then the project scope holds no plugin data
    Then the "claude-plugins.json" file of the project scope declares no marketplaces
    Then the "claude-plugins.json" file of the project scope declares no plugins

  Scenario: The last record of a name takes its checks and its filter along
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | bar  | 1.0.0   |
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Ctrl+F End Space Escape" in the plugin browser
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 (1 hidden) · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right Right End Enter End Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ spare [user]
      1 available -- {home}/marketplaces/spare
      ✓ Removed marketplace tools.
      1\u20131 of 1
      """
    When the user presses "Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      1 available -- {home}/marketplaces/spare
      ❯ tools [user]
      1 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools.
      1\u20132 of 2
      """
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [user]
        [x] ○ bar (available)  @spare  [user]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · i install 1 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A name of the other scope keeps its checks and its filter
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | bar  | 1.0.0   |
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Down Space Down Space Ctrl+F End Space Escape" in the plugin browser
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 (1 hidden) · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right Right End Enter End Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      spare [user]
      1 available -- {home}/marketplaces/spare
      ❯ tools [project]
      1 available -- {home}/marketplaces/tools
      ✓ Removed marketplace tools from User scope.
      1\u20132 of 2
      """
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters (1) ^F   Bootstrap ^B
      """
    When the user presses "Ctrl+F End Space Escape Right Left" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ○ app (available)  @tools  [project]
        [x] ○ bar (available)  @spare  [user]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A removal that ends late closes the page of a plugin that went with it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | one  | 1.0.0   |
    Given the marketplace "spare" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install one@spare --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter Right" in the plugin browser
    Then the removal question highlights "Remove"
    When the user starts the marketplace command while its first read is pending
    Then the browser says "Removing marketplace tools…" above its hints
    When the user presses "Escape" while the browser works and sees "‹ tools [project]"
    When the user presses "Escape" while the browser works and sees "❯ tools [project]"
    When the user presses "Left" while the browser works and sees "❯ ● app (installed)  @tools  [project]"
    When the user presses "Enter" while the browser works and sees "‹ app"
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ❯ ● one (installed)  @spare  [project]
      ✓ Removed marketplace tools and uninstalled app.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ spare [project]
      1 available • 1 installed -- {home}/marketplaces/spare
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | one@spare | 1.0.0   | true    |

  Scenario: Retry of a failed removal asks again
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   app
      Autoupdate:  off
      Browse plugins (1)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      ❯ Remove marketplace
      ⊘ Remove marketplace failed for tools: lock held. See Messages.
      """
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Remove marketplace failed for tools: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin marketplace remove tools --scope project
      ❯ Open marketplace
      Retry
      Dismiss message
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      app@tools
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    Then the removal question highlights "Cancel"
    When the user presses "Escape" in the plugin browser
    When the other process releases the state lock of the project scope
    When the user presses "Enter Down Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Removed marketplace tools and uninstalled app.  [project]
      /claude:plugin marketplace remove tools --scope project
      ⊘ Remove marketplace failed for tools: lock held.  [project]
      /claude:plugin marketplace remove tools --scope project
      ✓ Removed marketplace tools and uninstalled app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Remove marketplace failed for tools: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin marketplace remove tools --scope project
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the project scope holds no marketplace record
    Then the project scope holds no plugin data

  Scenario: A removal ends by itself after the browser closes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | one  | 1.0.0   |
    Given the marketplace "spare" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install one@spare --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "App data"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter Right" in the plugin browser
    Then the removal question highlights "Remove"
    When the user starts the marketplace command while its first read is pending
    Then the browser says "Removing marketplace tools…" above its hints
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | one@spare | 1.0.0   | true    |
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text     |
      | notes.txt | App data |
    When the pending browser read finishes
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the project scope holds no data directory for the marketplace "tools"
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | one@spare | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | spare | {home}/marketplaces/spare |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Removed marketplace tools and uninstalled app.  [project]
      /claude:plugin marketplace remove tools --scope project
      1\u20131 of 1   Changes applied. Reload now ^R
      """

  Scenario: A removal that stops halfway says what went
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the published plugin "lib" of the marketplace "tools" has these agents:
      | file        | name     | description        | tools | body              |
      | reviewer.md | reviewer | Reviews the notes. | Read  | Review the notes. |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the agents folder of the project scope holds the file "pi-claude-marketplace-lib-reviewer.md" damaged, with this text:
      """
      ---
      name: [
      ---

      Review the notes.
      """
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "App data"
    Given the data directory of "lib@tools" in the project scope holds the file "notes.txt" with the text "Lib data"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter Right Enter" in the plugin browser
    Then the browser reports "⊘ Remove marketplace failed for tools. Uninstalled: app. Failed: lib. See Messages." and "Installed:   lib" with reload
    Then the uninstall has removed the data directory of "app@tools" from the project scope
    Then the data directory of "lib@tools" in the project scope holds these files:
      | file      | text     |
      | notes.txt | Lib data |
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-lib-reviewer.md" with this text:
      """
      ---
      name: [
      ---

      Review the notes.
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Failed to remove 1 agent(s)" and "pi-claude-marketplace-lib-reviewer" with reload
    Then the browser reports "lib: source mismatch" and "The configuration still declares the marketplace." with reload
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      lib@tools
      Remove plugin declaration from Base: app@tools.
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      Changes applied. Reload now ^R
      """
    Then the removal question highlights "Cancel"
    When the user has deleted the agent file "pi-claude-marketplace-lib-reviewer.md" in the project scope
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "❯ ✓ Removed marketplace tools and uninstalled lib.  [project]" and "⊘ Remove marketplace failed for tools. Uninstalled: app. Failed: lib." with reload
    Then the project scope holds no marketplace record
    Then the project scope holds no plugin data
    Then the agents directory of the project scope holds no files

  Scenario: Removal warns about data saved by a previous uninstall
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Kept by the user."
    Given the user has run "/claude:plugin uninstall app@tools --scope project --keep-data"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      No plugin of this marketplace is installed in this scope.
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Cancel    Remove
      """
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text              |
      | notes.txt | Kept by the user. |
    When the user presses "Enter Right Enter" in the plugin browser
    Then the browser reports "✓ Removed marketplace tools." and "No marketplaces. Add one or run Bootstrap." without reload
    Then the project scope holds no data directory for the marketplace "tools"

  Scenario: A removal asks again for a new declaration and an unapplied plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | extra | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has deleted the config files of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter" in the plugin browser
    Then the browser reports "No configuration declares this marketplace. This removes what is left of it." and "Cancel    Remove" without reload
    When the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Right Enter" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    Then the removal question highlights "Cancel"
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      No plugin of this marketplace is installed in this scope.
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Cancel    Remove
      ⊘ Removal preview changed. Review it again. See Messages.
      """
    When a config in scope project and layer local, with this text:
      """
      {"schemaVersion":1,"plugins":{"extra@tools":{"enabled":true}}}
      """
    When both scopes' declarations and staged files are remembered
    When the user presses "Right Enter" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    Then the removal question highlights "Cancel"
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      No plugin of this marketplace is installed in this scope.
      Remove plugin declaration from Local: extra@tools.
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Cancel    Remove
      ⊘ Removal preview changed. Review it again. See Messages.
      """

  Scenario: A plugin declared in neither configuration stays without a Local declaration
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given a config in scope project and layer base, with this text:
      """
      {"schemaVersion":1}
      """
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools |            |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Enter Down Enter" in the plugin browser
    Then the browser reports "app@tools (not declared in either configuration)" and "Will retain:" without reload
    Then the removal question highlights "Cancel"

  Scenario: A removed marketplace reports undeleted saved data
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "User notes" to its data directory in the user scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Project notes" to its data directory in the project scope
    Given the saved data of "app@tools" in the project scope is read-only
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 180 columns wide
    When the files of the user scope are remembered
    When the user presses "Right Right Enter End Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the project scope holds no marketplace record
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text          |
      | notes.txt | Project notes |
    Then the files of the user scope are unchanged
    Then the browser reports "✓ Removed marketplace tools from Project scope and uninstalled app. Saved data may remain for tools [project]." and "❯ tools [user]" with reload
    When the user presses "Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Removed marketplace tools from Project scope and uninstalled app. Saved data may remain for tools [project].
      Uninstalled app@tools.
      Scope: [project]
      /claude:plugin marketplace remove tools --scope project
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: Removal keeps its confirmation when only dependent order changes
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
    Given the user has run "/claude:plugin install two@spare --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Remove marketplace tools?
      Project / Base · tools
      Applies to this repository. User installations are unchanged.
      Remove the final marketplace declaration and its plugin declarations from both Base and Local.
      Will uninstall:
      lib@tools
      Still needed by:
      one@spare
      two@spare
      Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.
      Plugins that still need them keep loading. The next /claude:plugin apply disables them while tools is missing.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    Then the removal question highlights "Cancel"
    When the user has run "/claude:plugin uninstall one@spare --scope project"
    When the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | two  | 1.0.0   | lib@tools    |
      | one  | 2.0.0   | lib@tools    |
    When the user has run "/claude:plugin install one@spare --scope project"
    When the user has run "/claude:plugin uninstall two@spare --scope project"
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "✓ Removed marketplace tools and uninstalled lib." and "Still needed by one@spare." with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | one@spare | 2.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
