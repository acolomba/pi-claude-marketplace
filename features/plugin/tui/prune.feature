Feature: Plugin TUI prune

  A prune of a scope removes the dependencies that no installed plugin needs any more, with their saved data. A dry run
  names them first and changes nothing. The command selects again when it runs, so it keeps what the user installed and
  what a disabled plugin needs. Local plugins stand in for published ones.

  Scenario: The form of a prune starts on User without a dry run
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      ❯ Scope: (x) Project (this repository)  ( ) User (all projects)
      [ ] Dry run
      The saved data of what it removes is deleted.
      Prune
      """
    When the user presses "Escape Escape Left Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ fmt
      Status:       ● installed
      Marketplace:  extras
      Scope:        user
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in Project scope
      ❯ Info
      ✓ Installed fmt.
      Changes applied. Reload now ^R
      """
    When the files of the user scope are remembered
    When the files of the project scope are remembered
    When the user presses "Escape Right Ctrl+A End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      ❯ Scope: ( ) Project (this repository)  (x) User (all projects)
      [ ] Dry run
      The saved data of what it removes is deleted.
      Prune
      Changes applied. Reload now ^R
      """
    When the user presses "Space Down Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      Scope: (x) Project (this repository)  ( ) User (all projects)
      ❯ [x] Dry run
      The saved data of what it removes is deleted.
      Prune
      Changes applied. Reload now ^R
      """
    When the user clicks "User (all projects)" in the plugin browser
    When the user clicks "[x]" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      Scope: ( ) Project (this repository)  (x) User (all projects)
      ❯ [ ] Dry run
      The saved data of what it removes is deleted.
      Prune
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      Changes applied. Reload now ^R
      """
    Then the files of the user scope are unchanged
    Then the files of the project scope are unchanged

  Scenario: A dry run names what would go and changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | gone | 1.0.0   | lib, old     |
      | lib  | 1.0.0   |              |
      | old  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins with dependencies:
      | name | version | dependencies |
      | kit  | 1.0.0   | mid          |
      | mid  | 1.0.0   |              |
      | tool | 1.0.0   |              |
    Given the marketplace "more" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given the user has run "/claude:plugin install tool@more --scope project"
    Given the user has run "/claude:plugin install kit@more --scope project"
    Given the user has run "/claude:plugin uninstall kit@more --scope project"
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the user scope are remembered
    When the files of the project scope are remembered
    When the user presses "Right Ctrl+A End Enter Down Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ Would prune 2 unused dependencies: lib@tools, old@tools
      """
    Then the files of the user scope are unchanged
    Then the files of the project scope are unchanged
    When the user presses "Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Would prune 2 unused dependencies: lib@tools, old@tools
      lib@tools [user]: would go.
      old@tools [user]: would go.
      Scope: [user]
      /claude:plugin prune --scope user --dry-run
      ❯ Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A prune removes unused dependencies and names them
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | gone | 1.0.0   | lib, old     |
      | lib  | 1.0.0   |              |
      | old  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins with dependencies:
      | name | version | dependencies |
      | kit  | 1.0.0   | mid          |
      | mid  | 1.0.0   |              |
      | tool | 1.0.0   |              |
    Given the marketplace "more" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given the user has run "/claude:plugin install tool@more --scope project"
    Given the user has run "/claude:plugin install kit@more --scope project"
    Given the user has run "/claude:plugin uninstall kit@more --scope project"
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the user scope
    Given the plugin "old@tools" has written the file "notes.txt" with the text "Notes of old" to its data directory in the user scope
    Given the plugin "mid@more" has written the file "notes.txt" with the text "Notes of mid" to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the project scope are remembered
    When the user presses "Right Ctrl+A End Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ Pruned 2 unused dependencies: lib@tools, old@tools
      Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the user scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    Then the prune has removed the data directory of "lib@tools" from the user scope
    Then the prune has removed the data directory of "old@tools" from the user scope
    Then the files of the project scope are unchanged
    When the user presses "Escape Ctrl+S Ctrl+S" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Pruned 2 unused dependencies: lib@tools, old@tools
      lib@tools [user]: removed.
      old@tools [user]: removed.
      Scope: [user]
      /claude:plugin prune --scope user
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A prune with nothing to remove says so
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the user scope are remembered
    When the user presses "Right Ctrl+A End Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ No unused dependencies to prune.
      """
    When the user presses "Enter Down Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ No unused dependencies to prune.
      """
    Then the files of the user scope are unchanged
    When the user presses "Escape Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ No unused dependencies to prune.  [user]
      /claude:plugin prune --scope user --dry-run
      ✓ No unused dependencies to prune.  [user]
      /claude:plugin prune --scope user
      1\u20132 of 2
      """

  Scenario: A prune keeps what the user installed and what a disabled plugin needs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | dep          |
      | dep  | 1.0.0   |              |
      | free | 1.0.0   |              |
      | gone | 1.0.0   | own, free    |
      | own  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin install own@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin disable app@tools --scope user"
    Given the plugin "own@tools" has written the file "notes.txt" with the text "Notes of own" to its data directory in the user scope
    Given the plugin "dep@tools" has written the file "notes.txt" with the text "Notes of dep" to its data directory in the user scope
    Given the plugin "free@tools" has written the file "notes.txt" with the text "Notes of free" to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A End Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ Pruned 1 unused dependency: free@tools
      Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
      | dep@tools | 1.0.0   | true    |
      | own@tools | 1.0.0   | true    |
    Then the user scope stages these skills and prompts:
      | kind  | name      |
      | skill | dep-skill |
      | skill | own-skill |
    Then the prune has kept the file "notes.txt" with the text "Notes of own" of "own@tools" in the user scope
    Then the prune has kept the file "notes.txt" with the text "Notes of dep" of "dep@tools" in the user scope
    Then the prune has removed the data directory of "free@tools" from the user scope
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A prune while another Pi works changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | gone | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the user scope are remembered
    When the user presses "Right Ctrl+A End Enter Down Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ Would prune 1 unused dependency: lib@tools
      """
    When the user presses "Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      Scope: ( ) Project (this repository)  (x) User (all projects)
      [ ] Dry run
      The saved data of what it removes is deleted.
      ❯ Prune
      ⊘ Prune failed: lock held. See Messages.
      """
    Then the files of the user scope are unchanged
    When the other process releases the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ Pruned 1 unused dependency: lib@tools
      Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the user scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A prune that cannot read a plugin's dependencies removes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | gone | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the user scope are remembered
    When the user presses "Right Ctrl+A End Enter Down Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      Scope: ( ) Project (this repository)  (x) User (all projects)
      [x] Dry run
      The saved data of what it removes is deleted.
      ❯ Prune
      ⊘ Prune failed: unreadable. See Messages.
      """
    When the user presses "Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      Scope: ( ) Project (this repository)  (x) User (all projects)
      [ ] Dry run
      The saved data of what it removes is deleted.
      ❯ Prune
      ⊘ Prune failed: unreadable. See Messages.
      """
    Then the files of the user scope are unchanged
    When the user presses "Escape Escape Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Prune failed: unreadable.
      app@tools [user]: unreadable.
      cannot read the dependencies of app@tools: its own manifest is present but cannot be read
      Scope: [user]
      /claude:plugin prune --scope user
      ❯ Retry
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Prune refuses a new orphan after a dry run
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name  | version | dependencies |
      | app   | 1.0.0   |              |
      | fresh | 1.0.0   |              |
      | gone  | 1.0.0   | old          |
      | old   | 1.0.0   |              |
      | tool  | 1.0.0   | fresh        |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install tool@tools --scope user"
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given the plugin "old@tools" has written the file "notes.txt" with the text "Notes of old" to its data directory in the user scope
    Given the plugin "fresh@tools" has written the file "notes.txt" with the text "Notes of fresh" to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A End Enter Down Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ Would prune 1 unused dependency: old@tools
      """
    When the user has run "/claude:plugin uninstall tool@tools --scope user"
    When the files of the user scope are remembered
    When the user presses "Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      Scope: ( ) Project (this repository)  (x) User (all projects)
      [ ] Dry run
      The saved data of what it removes is deleted.
      ❯ Prune
      ⊘ More dependencies are unused. Run Dry run again. See Messages.
      """
    Then the files of the user scope are unchanged
    Then the installation record of the user scope holds these plugins:
      | id          | version | enabled |
      | app@tools   | 1.0.0   | true    |
      | fresh@tools | 1.0.0   | true    |
      | old@tools   | 1.0.0   | true    |
    Then the prune has kept the file "notes.txt" with the text "Notes of old" of "old@tools" in the user scope
    Then the prune has kept the file "notes.txt" with the text "Notes of fresh" of "fresh@tools" in the user scope
    When the user presses "Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ Would prune 2 unused dependencies: fresh@tools, old@tools
      """
    When the user presses "Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ Pruned 2 unused dependencies: fresh@tools, old@tools
      Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the prune has removed the data directory of "old@tools" from the user scope
    Then the prune has removed the data directory of "fresh@tools" from the user scope
    Then the user scope stages these skills and prompts:
      | kind  | name      |
      | skill | app-skill |
    When the user presses "Escape Left Left Left End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Would prune 1 unused dependency: old@tools
      old@tools [user]: would go.
      Scope: [user]
      /claude:plugin prune --scope user --dry-run
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Prune reports saved data it could not delete
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | gone | 1.0.0   | lib, old     |
      | lib  | 1.0.0   |              |
      | old  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install gone@tools --scope user"
    Given the user has run "/claude:plugin uninstall gone@tools --scope user"
    Given the plugin "lib@tools" has written the file "notes.txt" with the text "Notes of lib" to its data directory in the user scope
    Given the plugin "old@tools" has written the file "notes.txt" with the text "Notes of old" to its data directory in the user scope
    Given the saved data of "lib@tools" in the user scope is read-only
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Prune
      ❯ Scope: ( ) Project (this repository)  (x) User (all projects)
      [ ] Dry run
      The saved data of what it removes is deleted.
      Prune
      """
    When the user presses "End Enter" in the plugin browser
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the data directory of "lib@tools" in the user scope holds these files:
      | file      | text         |
      | notes.txt | Notes of lib |
    Then the prune has removed the data directory of "old@tools" from the user scope
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Pruned 2 unused dependencies: lib@tools, old@tools
      lib@tools [user]: removed.
      Saved data may remain.
      old@tools [user]: removed.
      Scope: [user]
      /claude:plugin prune --scope user
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
