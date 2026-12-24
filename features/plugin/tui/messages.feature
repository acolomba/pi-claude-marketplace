Feature: Plugin TUI messages

  The Messages tab keeps the result of every operation that the browser ran since Pi loaded the extension, newest first.
  The scenarios run real operations on local marketplaces in a real Pi terminal.

  Scenario: Messages says that there are none yet
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the tab strip names "Messages"
    Then the plugin browser has no search field
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    Then the plugin browser shows these hints:
      """

      ← → tabs · Esc close
      """

  Scenario: Messages lists results with their scope and command
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    When the user presses "End Enter Right Enter" in the plugin browser
    When the user presses "Escape Down Space" in the plugin browser
    Then the tab strip names "Messages (2)"
    When the user presses "Right Right" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User
      """
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Disabled fmt.  [user]
      /claude:plugin disable fmt@extras --scope user
      ⊘ app stays installed: uninstall it from Local too.  [project]
      /claude:plugin uninstall app@tools --scope project
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Enter details
      ← → tabs · Esc close
      """

  Scenario: The scope of Messages narrows the list and not the count
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Down Space" in the plugin browser
    When the user presses "Right Right Ctrl+S" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the plugin browser shows these rows:
      """
      No messages in Project scope. Operation results appear here.
      Changes applied. Reload now ^R
      """
    When the user presses "Left Left Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    When the user presses "End Enter Right Enter" in the plugin browser
    When the user presses "Escape Right Right" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  (x) Project  ( ) User
      """
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ app stays installed: uninstall it from Local too.  [project]
      /claude:plugin uninstall app@tools --scope project
      1\u20131 of 1   Changes applied. Reload now ^R
      """
