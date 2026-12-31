Feature: Plugin TUI reset

  Reset previews what each scope loses and rebuilds before asking for confirmation.
  The marketplaces and plugin data belong to a disposable Pi home and project.

  Background:
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |

  Scenario: Reset starts with Cancel and keeps both scopes unchanged
    Given pi traces plugin picker file operations
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Personal." to its data directory in the user scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Repository." to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the project scope are remembered
    When the files of the user scope are remembered
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      ❯ Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reset
      Scope
      ❯ All
      Project
      User
      [ ] Keep data
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When the user starts tracing the confirmation
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reset Project and User?
      Scopes: Project and User
      Delete saved plugin data before rebuilding.
      Rebuild app@tools [project]
      Rebuild app@tools [user]
      Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace
      declarations.
      Reload after recovery to activate the rebuilt artifacts.
      Keep saved options and shared data (_shared).
      Delete all other data, including entries without an installation.
      Project: 1 data entry. Rebuild marketplaces: tools.
      Installed: app@tools 1.0.0.
      User: 1 data entry. Rebuild marketplaces: tools.
      Installed: app@tools 1.0.0.
      Cancel    Reset
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right Escape" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user presses "Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses the pointer on "Cancel"
    When the user drags the pointer to "Reset"
    When the user releases the pointer on "Reset"
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Reset"
    Then the files of the project scope are unchanged
    Then the files of the user scope are unchanged
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 0 times during confirmation

  Scenario Outline: Reset rebuilds only the chosen scope
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the <scope> scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Untouched." to its data directory in the <other> scope
    Given what the <scope> scope holds is remembered before the reset
    Given the user has deleted the installed skills of "app@tools" in the <scope> scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the <other> scope are remembered
    When the user presses "Left Down Down Enter <keys>" in the plugin browser
    Then the plugin browser marks the row "<choice>"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reset <choice>?
      Scope: <choice>
      <policy>
      Rebuild app@tools [<scope>]
      Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace
      declarations.
      Reload after recovery to activate the rebuilt artifacts.
      Keep saved options and shared data (_shared).
      <detail>
      <choice>: <loss>. Rebuild marketplaces: tools.
      Installed: app@tools 1.0.0.
      Cancel    Reset
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Reset"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Reset <choice> scope. Reload to activate." and "❯ Reset" with reload
    Then the <scope> scope holds what it held before the reset
    Then the files of the <other> scope are unchanged
    Then the reset has <effect> the notes of "app@tools" in the <scope> scope
    When the user presses "Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reset <choice> scope. Reload to activate.
      <choice>: sweep complete. <outcome>
      Removed generated files [<scope>].
      Added marketplace tools [<scope>]
      Installed <result> [<scope>]
      Scope: [<scope>]
      /claude:plugin reset --scope <flags>
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """

    Examples:
      | scope   | other   | choice  | keys            | policy                                      | detail                                                            | loss         | effect  | flags               | outcome       | result                |
      | project | user    | Project | Down            | Delete saved plugin data before rebuilding. | Delete all other data, including entries without an installation. | 1 data entry | deleted | project             | Data removed. | app@tools             |
      | user    | project | User    | Down Down       | Delete saved plugin data before rebuilding. | Delete all other data, including entries without an installation. | 1 data entry | deleted | user                | Data removed. | app@tools             |
      | project | user    | Project | End Space Up Up | Keep saved plugin data.                     | Keep data for unrecorded installations too.                       | data kept    | kept    | project --keep-data | Data kept.    | app@tools (data kept) |
      | user    | project | User    | End Enter Up    | Keep saved plugin data.                     | Keep data for unrecorded installations too.                       | data kept    | kept    | user --keep-data    | Data kept.    | app@tools (data kept) |

  Scenario: Reset All removes reviewed hard links across scopes
    Given the project and user scopes share a hard-linked data file before the reset
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter Enter" in the plugin browser
    Then the browser reports "Project: 1 data entry." and "User: 1 data entry." without reload
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset Project and User scopes. Data removed." and "❯ Reset" without reload
    Then the project scope holds no plugin data
    Then the user scope holds no plugin data

  Scenario: Reset reports a data-only sweep
    Given the plugin "lost@tools" has written the file "notes.txt" with the text "Unrecorded." to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the user scope are remembered
    When the user presses "Left Down Down Enter Down Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses the pointer on "Reset"
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user releases the pointer on "Reset"
    Then the removal question highlights "Cancel"
    When the user clicks "Reset" in the plugin browser
    Then the browser reports "Reset Project scope. Data removed." and "❯ Reset" without reload
    Then the project scope holds no plugin data
    Then the files of the user scope are unchanged
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Reset Project scope. Data removed.  [project]
      /claude:plugin reset --scope project
      1\u20131 of 1
      """

  Scenario: Reset retains saved options and other owners
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "app@{home}/marketplaces/tools": { "options": { "mode": "PRIVATE8" } } }
      }
      """
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "app@{home}/marketplaces/tools": { "options": { "token": "HIDDEN71" } } } }
      """
    Given the config bytes of the user scope are remembered
    Given the agents directory of the user scope holds the file "mine.md" with the text "My own agent."
    Given the agents directory of the user scope holds the file "pi-claude-marketplace-other-notes.md" with the text "My own notes agent."
    Given the shared data of the user scope holds the file "session.env" with the text "Kept." before the reset
    Given what the user scope holds is remembered before the reset
    Given the user has deleted the installed skills of "app@tools" in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter" in the plugin browser
    When the user clicks "[ ] Keep data" in the plugin browser
    When the user clicks "User" in the plugin browser
    When the user clicks "User" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reset User?
      Scope: User
      Keep saved plugin data.
      Rebuild app@tools [user]
      Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace
      declarations.
      Reload after recovery to activate the rebuilt artifacts.
      Keep saved options and shared data (_shared).
      Keep data for unrecorded installations too.
      User: data kept. Rebuild marketplaces: tools.
      Installed: app@tools 1.0.0.
      Cancel    Reset
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Reset"
    When the user confirms the reset twice in one burst
    Then the browser reports "Reset User scope. Reload to activate." and "❯ Reset" with reload
    Then the user scope holds what it held before the reset
    Then the config bytes of the user scope are unchanged
    Then the reset has kept the file "session.env" with the text "Kept." in the shared data of the user scope
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "app@{home}/marketplaces/tools": { "options": { "token": "HIDDEN71" } } } }
      """
    Then the agents directory of the user scope holds these files:
      | file                                 | text                |
      | mine.md                              | My own agent.       |
      | pi-claude-marketplace-other-notes.md | My own notes agent. |
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Reset User scope. Reload to activate.  [user]
      /claude:plugin reset --scope user --keep-data
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the terminal has exposed no source credentials

  Scenario Outline: Reset reviews the incompatible scopes after Browse opens
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When another session prepares these installation records before reset:
      | project   | user   |
      | <project> | <user> |
    When the files of the project scope are remembered
    When the files of the user scope are remembered
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "‹ Reset <targets>?" and "Cancel    Reset" without reload
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset <targets> <noun>." and "❯ Reset" without reload
    Then the reset has <project effect> the notes of "app@tools" in the project scope
    Then the reset has <user effect> the notes of "app@tools" in the user scope

    Examples:
      | project | user    | targets          | noun   | project effect | user effect |
      | current | current | Project and User | scopes | deleted        | deleted     |
      | earlier | current | Project          | scope  | deleted        | kept        |
      | current | earlier | User             | scope  | kept           | deleted     |
      | earlier | earlier | User and Project | scopes | deleted        | deleted     |

  Scenario Outline: Reset honors a single choice during recovery
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When another session prepares these installation records before reset:
      | project   | user   |
      | <project> | <user> |
    When the files of the <other> scope are remembered
    When the user presses "Enter <keys> Enter" in the plugin browser
    Then the browser reports "‹ Reset <choice>?" and "1 data entry." without reload
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset <choice> scope." and "❯ Reset" without reload
    Then the reset has deleted the notes of "app@tools" in the <scope> scope
    Then the files of the <other> scope are unchanged

    Examples:
      | project | user    | choice  | keys      | scope   | other   |
      | earlier | current | Project | Down      | project | user    |
      | current | earlier | User    | Down Down | user    | project |
      | earlier | current | User    | Down Down | user    | project |
      | current | earlier | Project | Down      | project | user    |

  Scenario Outline: Reset refuses an unsafe recovery without losing the other result
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When another session damages this project file before reset:
      | file   |
      | <file> |
    When the files of the project scope are remembered
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "Project excluded." and "Check <file>." without reload
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset partially completed." and "❯ Reset" without reload
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Project: sweep incomplete." and "User: sweep complete. Data removed." without reload
    Then the files of the project scope are unchanged
    Then the reset has deleted the notes of "app@tools" in the user scope
    Then the terminal has exposed no source credentials

    Examples:
      | file                      |
      | state.json                |
      | claude-plugins.local.json |

    @mcp
    Examples:
      | file                      |
      | mcp-adapter.json          |
      | mcp.json                  |

  Scenario: Reset identifies the missing marketplace in Local
    Given a config in scope project and layer base, with this text:
      """
      {"marketplaces":{"tools":{"source":"{home}/marketplaces/tools"}}}
      """
    Given a config in scope project and layer local, with this text:
      """
      {"plugins":{"app@tools":{}}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter Enter" in the plugin browser
    Then the browser reports "Project excluded." and "Check claude-plugins.local.json." without reload
    Then the removal question highlights "Cancel"

  Scenario Outline: Reset refuses a changed preview
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When another session prepares these installation records before reset:
      | project   | user    |
      | <project> | current |
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "‹ Reset <targets>?" and "Cancel    Reset" without reload
    Then the removal question highlights "Cancel"
    When another session changes the reset target by "<change>"
    When the files of the project scope are remembered
    When the files of the user scope are remembered
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset targets changed." and "❯ Reset" without reload
    Then the files of the project scope are unchanged
    Then the files of the user scope are unchanged

    Examples:
      | project | targets          | change                    |
      | earlier | Project          | repairing the record      |
      | earlier | Project          | downgrading user          |
      | current | Project and User | replacing a plugin        |
      | current | Project and User | adding data               |
      | current | Project and User | changing the declarations |

  Scenario Outline: Reset retries only the unfinished scope
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When the user presses "<keys> Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When another process holds the state lock of the <scope> scope
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset partially completed." and "❯ Reset" without reload
    When the other process releases the state lock of the <scope> scope
    When the files of the <other> scope are remembered
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "<completed>: sweep complete. Data <action>." and "❯ Retry" without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "‹ Reset <choice>?" and "<policy>" without reload
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "Retry"
    When the user presses "Enter Right Enter" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the browser reports "Reset <choice> scope." and "/claude:plugin reset --scope <flags>" without reload
    Then the files of the <other> scope are unchanged
    Then the reset has <effect> the notes of "app@tools" in the <scope> scope
    When the user presses "Down Enter" in the plugin browser
    Then the browser reports "<choice>: sweep incomplete." and "❯ Dismiss message" without reload

    Examples:
      | scope   | other   | choice  | completed | keys                 | action  | policy                                      | flags               | effect  |
      | project | user    | Project | User      | Enter End Space Home | kept    | Keep saved plugin data.                     | project --keep-data | kept    |
      | user    | project | User    | Project   | Enter End Space Home | kept    | Keep saved plugin data.                     | user --keep-data    | kept    |
      | project | user    | Project | User      | Enter                | removed | Delete saved plugin data before rebuilding. | project             | deleted |
      | user    | project | User    | Project   | Enter                | removed | Delete saved plugin data before rebuilding. | user                | deleted |

  Scenario: Reset retries only unresolved recovery work
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When another session prepares these installation records before reset:
      | project | user    |
      | earlier | current |
    When the user presses "Enter Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When another process holds the state lock of the project scope
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset failed." and "❯ Reset" without reload
    When the other process releases the state lock of the project scope
    When another session changes the reset target by "repairing the record"
    When the files of the project scope are remembered
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Project: sweep incomplete." and "❯ Dismiss message" without reload
    Then the files of the project scope are unchanged

  Scenario: Reset keeps its result after closing during rebuild
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given what the project scope holds is remembered before the reset
    Given the user has deleted the installed skills of "app@tools" in the project scope
    Given pi runs with the scripted model
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                    |
      |       | bash | {"command": "until [ -e tool-may-end ]; do sleep 0.1; done"} |
      | Done. |      |                                                              |
    Given the user starts the prompt "Wait for the file" in pi's terminal, whose tool keeps running
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter Down Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user confirms reset while the marketplace read is pending
    Then the browser reports "Work continues after close. See Messages." and "Resetting Project scope…" without reload
    When the user presses "Down" while the browser works and sees "❯ Reload now"
    When the user presses "Enter" while the browser works and sees "Still resetting Project scope. Wait for it to finish."
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" while an operation runs and sees "Resetting Project scope…"
    When the pending browser read finishes
    When the user presses "Left Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the browser reports "Reset Project scope." and "Reload to activate." with reload
    Then the project scope holds what it held before the reset
    When the user presses "Escape" in the plugin browser
    When the tool of the running prompt ends

  @mcp
  Scenario: Reset activates the rebuilt skill and server
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has deleted the installed skills of "app@tools" in the user scope
    Given the published plugin "app" of the marketplace "tools" has the stub mcp server "stub"
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter Down Down Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Reset"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Reset User scope." and "❯ Reset" with reload
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"
    Then the running pi can call the stub mcp server of app

  Scenario: Reset restores a missing base file after Autoapply refuses an old record
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left" in the plugin browser
    Then the plugin browser marks the row "Autoapply"
    When the user presses "Enter Down" in the plugin browser
    When the installation record of the project scope is rewritten as release "0.23.0" wrote it
    When the user has deleted the config files of the project scope
    When the user presses "Space" in the plugin browser
    Then the browser reports "project scope refused" and "schema version 3" without reload
    When the user presses "Escape Down Down Enter Enter" in the plugin browser
    Then the browser reports "‹ Reset Project?" and "Restore missing claude-plugins.json from installed records." without reload
    Then the removal question highlights "Cancel"
    Then the "claude-plugins.json" file of the project scope does not exist
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset Project scope." and "❯ Reset" with reload
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Restored claude-plugins.json." and "Installed app@tools [project]" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario Outline: Reset leaves both scopes intact when an unreadable user record blocks Project
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When the installation record of the project scope is rewritten <project>
    When the installation record of the user scope is rewritten <user>
    When the files of the project scope are remembered
    When the files of the user scope are remembered
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "User excluded. Check state.json." and "Project excluded. Check state.json." without reload
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    Then the files of the project scope are unchanged
    Then the files of the user scope are unchanged

    Examples:
      | project                                                 | user                                                |
      | as release "0.23.0" wrote it                             | with a schema version this release does not read     |
      | with a nonnumeric schema version before the reset        | with a schema version this release does not read     |
      | with a schema version this release does not read          | with a schema version this release does not read     |

  Scenario: Reset refuses aliased roots before showing a destructive action
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When this project's .pi folder is a symbolic link to pi's agent folder
    When the files of the user scope are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "PI_CODING_AGENT_DIR" and "both scopes share one store" without reload
    Then the files of the user scope are unchanged

  @mcp
  Scenario: Reset removes marked servers without a project installation folder
    Given the published plugin "app" of the marketplace "tools" declares the mcp server "srv"
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter Down" in the plugin browser
    Then the plugin browser marks the row "Project"
    When the mcp.json file of the project scope holds this text, as release 0.19.2 wrote it:
      """
      {
        "mcpServers": {
          "mine": {
            "command": "pi-features-users-own-mcp-server"
          },
          "srv": {
            "command": "pi-features-absent-mcp-server",
            "args": [],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/tools/plugins/app",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/tools/app"
            },
            "_piClaudeMarketplace": {
              "plugin": "app",
              "marketplace": "tools"
            }
          }
        }
      }

      """
    When the user adds a comment to mcp.json in the project scope
    When the user presses "Enter" in the plugin browser
    Then the browser reports "‹ Reset Project?" and "MCP servers: 1." without reload
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the project scope has no browser installation record
    Then the browser reports "Reset finished with warnings." and "❯ Reset" without reload
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Removed MCP servers [project]." and "MCP [project]: comments dropped" without reload
    Then the mcp configuration file "mcp.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "mine": {
            "command": "pi-features-users-own-mcp-server"
          }
        }
      }

      """

  Scenario: Reset suggests Apply after a successful sweep and failed rebuild
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the project scope
    Given the config bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter Down Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the published plugin "app" of the marketplace "tools" has an unreadable skill file
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset partially completed." and "❯ Reset" without reload
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Project: sweep complete. Data removed. Rebuild incomplete." and "❯ Dismiss message" without reload
    Then the browser reports "/claude:plugin apply --scope project" and "Failed app@tools (permission denied)" without reload
    Then the project scope has no installed plugins
    Then the project scope holds no plugin data
    Then the config bytes of the project scope are unchanged

  Scenario: Reset rejects a changed target after opening a retry
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the project scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When the user presses "Enter Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When another process holds the state lock of the project scope
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset partially completed." and "❯ Reset" without reload
    When the other process releases the state lock of the project scope
    When the files of the user scope are remembered
    When the user presses "Left Enter Enter" in the plugin browser
    Then the browser reports "‹ Reset Project?" and "1 data entry." without reload
    Then the removal question highlights "Cancel"
    When another session changes the reset target by "adding data"
    When the files of the project scope are remembered
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "Reset targets changed." and "/claude:plugin reset --scope project" without reload
    Then the files of the project scope are unchanged
    Then the files of the user scope are unchanged
