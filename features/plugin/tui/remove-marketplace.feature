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
      Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.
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
    When the user presses "Right Enter" in the plugin browser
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


  Scenario: The question names a plugin of another marketplace that still needs one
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
      Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.
      Plugins that still need them keep loading. The next /claude:plugin apply disables them while tools is missing.
      Reload after removal to update the active session.
      Cancel    Remove
      """
    When the user has run "/claude:plugin install two@spare --scope project"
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

      Enter select · Esc back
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
      Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.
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
      Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.
      Reload after removal to update the active session.
      Cancel    Remove
      ⊘ Removal preview changed. Review it again.
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Removed marketplace tools" and "uninstalled 2 plugins." with reload
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the project scope holds no marketplace record
    Then the project scope holds no plugin data
