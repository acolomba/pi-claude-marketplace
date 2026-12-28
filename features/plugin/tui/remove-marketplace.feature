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
