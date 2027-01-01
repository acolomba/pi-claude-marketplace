Feature: Plugin TUI autoapply

  Settings shows each file's Autoapply value and the value Pi will use on its next load.
  The scenarios edit real configuration files in a disposable Pi home with a local marketplace.

  Scenario: Autoapply shows the winning file after each change
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User      ❯ Inherit      Inherit
      Project     Inherit      Inherit
      Effective: Off · default
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ scope · ← → column · Space/Enter change
      Esc back · ? help
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User      ❯ On           Inherit
      Project     Inherit      Inherit
      Effective: On · [user] Base
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      ✓ Turned Autoapply on in User scope (Base).
      """
    When the user presses "Down Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User        On           Inherit
      Project     Inherit    ❯ On
      Effective: On · [project] Local
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      ✓ Turned Autoapply on in Project scope (Local).
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User        On           Inherit
      Project     Inherit    ❯ Off
      Effective: Off · [project] Local
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      ✓ Turned Autoapply off in Project scope (Local).
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User        On           Inherit
      Project     Inherit    ❯ Inherit
      Effective: On · [user] Base
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      ✓ Set Autoapply to Inherit in Project scope (Local).
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: On · [user] Base
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    Then the "claude-plugins.json" file of the user scope sets autoapply to on and holds nothing else
    Then the "claude-plugins.local.json" file of the user scope does not exist
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the installation record of the project scope holds no plugins
    Then the user scope holds no marketplace record
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      {
        "schemaVersion": 1
      }

      """

  Scenario: Autoapply keeps the winning file under an override
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer local, with this text:
      """
      { "autoapply": false }
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · [project] Local
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Enter Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User      ❯ On           Inherit
      Project     Inherit      Off
      Effective: Off · [project] Local
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      ✓ Turned Autoapply on in User scope (Base). Project scope Local keeps it off.
      """
    Then the "claude-plugins.json" file of the user scope sets autoapply to on and holds nothing else
    Then the "claude-plugins.local.json" file of the user scope does not exist
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the installation record of the project scope holds no plugins
    Then the user scope holds no marketplace record
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { "autoapply": false }
      """

  Scenario Outline: Autoapply changes only the clicked cell
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter <away>" in the plugin browser
    When the user clicks "Autoapply <row> <column>" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      <user row>
      <project row>
      Effective: On · [<scope>] <column>
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      ✓ Turned Autoapply on in <row> scope (<column>).
      """
    When the user presses "Space <move>" in the plugin browser
    When the user clicks "Autoapply <row> <column>" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    Then the git host receives no request
    Then the "<file>" file of the <scope> scope holds this text:
      """
      {
        "schemaVersion": 1
      }

      """
    Then the "<sibling>" file of the <scope> scope does not exist
    Then the "claude-plugins.json" file of the <other scope> scope does not exist
    Then the "claude-plugins.local.json" file of the <other scope> scope does not exist

    Examples:
      | row     | column | away       | user row                         | project row                      | scope   | file                      | sibling                   | other scope | move  |
      | User    | Base   | Down Right | User      ❯ On           Inherit | Project     Inherit      Inherit | user    | claude-plugins.json       | claude-plugins.local.json | project     | Right |
      | User    | Local  | Down       | User        Inherit    ❯ On      | Project     Inherit      Inherit | user    | claude-plugins.local.json | claude-plugins.json       | project     | Left  |
      | Project | Base   | Right      | User        Inherit      Inherit | Project   ❯ On           Inherit | project | claude-plugins.json       | claude-plugins.local.json | user        | Right |
      | Project | Local  | Right Left | User        Inherit      Inherit | Project     Inherit    ❯ On      | project | claude-plugins.local.json | claude-plugins.json       | user        | Left  |

  Scenario: Autoapply ignores a canceled or misplaced click
    Given the config bytes of the project scope are remembered
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter" in the plugin browser
    When the user clicks "Autoapply User gutter" in the plugin browser, which changes nothing
    When the user clicks "Scope       Base" in the plugin browser, which changes nothing
    When the user presses the pointer on "Autoapply User Base"
    When the user releases the pointer on "Autoapply User Local"
    When the user presses the pointer on "Autoapply Project Local"
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user releases the pointer on "Autoapply Project Local"
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User      ❯ Inherit      Inherit
      Project     Inherit      Inherit
      Effective: Off · default
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      """
    Then the git host receives no request
    Then the config bytes of the project scope are unchanged
    Then the config bytes of the user scope are unchanged

  Scenario: Autoapply ignores Project until Pi trusts it
    Given pi runs with the scripted model in a project the user marked "do not trust"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down Right Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User        Inherit      Inherit
      Project     Inherit    ❯ On
      Effective: Off · default
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Pi ignores Project settings until you trust it.
      ✓ Turned Autoapply on in Project scope (Local). Pi ignores untrusted project settings.
      """
    Then the "claude-plugins.local.json" file of the project scope sets autoapply to on and holds nothing else
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the "claude-plugins.json" file of the user scope does not exist
    Then the "claude-plugins.local.json" file of the user scope does not exist

  Scenario: Autoapply reports a shadowed save in Messages
    Given a config in scope project and layer local, with this text:
      """
      { "autoapply": true }
      """
    Given a config in scope user and layer local, with this text:
      """
      { "autoapply": true }
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Right Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User        Inherit    ❯ Off
      Project     Inherit      On
      Effective: On · [project] Local
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      ✓ Turned Autoapply off in User scope (Local). Project scope Local keeps it on.
      """
    When the user presses "Space Escape Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Set Autoapply to Inherit in User scope (Local).  [user]
      /claude:plugin autoapply inherit --scope user --local
      ✓ Turned Autoapply off in User scope (Local). Project scope Local keeps it on.  [user]
      /claude:plugin autoapply off --scope user --local
      1\u20132 of 2
      """
    Then the "claude-plugins.local.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1
      }

      """
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { "autoapply": true }
      """

  Scenario: An Autoapply edit waits until the next load
    Given the browser terminal loads the plugin registry probe
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down Right Space" in the plugin browser
    Then the browser reports "Effective: On · [project] Local" and "✓ Turned Autoapply on in Project scope (Local)." without reload
    Then the installation record of the project scope holds no plugins
    When the user presses "Escape Down Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When the user presses "Down" in the plugin browser
    Then the plugin browser marks the row "Reload now"
    When the user presses "Enter" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the running pi has the skill "app-skill"

  Scenario: Autoapply preserves the files after a refusal for a malformed sibling
    Given a config in scope project and layer local, with this text:
      """
      {}
      """
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter" in the plugin browser
    When the project file "claude-plugins.local.json" becomes unreadable
    When the user presses "Space" in the plugin browser
    Then the browser reports "claude-plugins.local.json" and "invalid manifest" without reload
    Then the config bytes of the user scope are unchanged
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      {
      """

  Scenario: Autoapply preserves the files after a refusal for a locked target
    Given the config bytes of the project scope are remembered
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down Right" in the plugin browser
    When another process holds the state lock of the project scope
    When the user presses "Space" in the plugin browser
    Then the browser reports "lock held" and "Project     Inherit    ❯ Inherit" without reload
    Then the config bytes of the project scope are unchanged
    Then the config bytes of the user scope are unchanged
    When the other process releases the state lock of the project scope
    When the user presses "Escape Left Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Retry
      Dismiss message
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ✓ Turned Autoapply on in Project scope (Local).  [project]
      /claude:plugin autoapply on --scope project --local
      ❯ ⊘ Autoapply failed for claude-plugins.local.json [project]: lock held.  [project]
      /claude:plugin autoapply on --scope project --local
      ✓ Turned Autoapply on in Project scope (Local).
      1\u20132 of 2
      """
    Then the "claude-plugins.local.json" file of the project scope sets autoapply to on and holds nothing else
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the config bytes of the user scope are unchanged

  Scenario: A failed Autoapply message drops Retry when the file already matches
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down Right" in the plugin browser
    When another process holds the state lock of the project scope
    When the user presses "Space" in the plugin browser
    Then the browser reports "lock held" and "Project     Inherit    ❯ Inherit" without reload
    When the other process releases the state lock of the project scope
    When a config in scope project and layer local, with this text:
      """
      {"autoapply":true}
      """
    When the user presses "Escape Left Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      """
    When a config in scope project and layer local, with this text:
      """
      {"autoapply":false}
      """
    When the user presses "Escape Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      """

  Scenario: Autoapply preserves the files after a refusal for a changed generation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the config bytes of the project scope are remembered
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down" in the plugin browser
    When the installation record of the project scope is rewritten as release "0.23.0" wrote it
    When the user presses "Space" in the plugin browser
    Then the browser reports "project scope refused" and "schema version 3" without reload
    Then the config bytes of the project scope are unchanged
    Then the config bytes of the user scope are unchanged

  Scenario: Autoapply preserves the files after a refusal for shared roots
    Given the config bytes of the project scope are remembered
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter" in the plugin browser
    When this project's .pi folder is a symbolic link to pi's agent folder
    When the user presses "Space" in the plugin browser
    Then the browser reports "PI_CODING_AGENT_DIR" and "both scopes share one store" without reload
    Then the config bytes of the project scope are unchanged
    Then the config bytes of the user scope are unchanged

  Scenario: Autoapply keeps a late save out of another page
    Given a config in scope project and layer base, with this text:
      """
      {}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down Right" in the plugin browser
    When the user starts the autoapply save while its first read is pending
    Then the browser reports "Work continues after close. See Messages." and "Saving Autoapply…" without reload
    When the user presses "Space" while the browser works and sees "Still saving Autoapply. Wait for it to finish."
    When the user presses "Escape" while the browser works and sees "❯ Autoapply"
    When the user presses "Left" while the browser works and sees "No messages. Operation results appear here."
    When the user presses "Right" while the browser works and sees "Effective: Off · default"
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: On · [project] Local
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Turned Autoapply on in Project scope (Local).  [project]
      /claude:plugin autoapply on --scope project --local
      1\u20131 of 1
      """
    Then the "claude-plugins.local.json" file of the project scope sets autoapply to on and holds nothing else
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Inherit preserves a Base edit made during the save
    Given a config in scope project and layer base, with this text:
      """
      {"autoapply":false}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down" in the plugin browser
    When the user starts the autoapply save while its first read is pending
    When a config in scope project and layer base, with this text:
      """
      {"autoapply":false,"future":"keep"}
      """
    When the pending browser read finishes
    Then the "claude-plugins.json" file of the project scope holds this text:
      """
      {
        "future": "keep"
      }

      """

  Scenario: Autoapply recovers after a failed refresh
    Given a config in scope project and layer base, with this text:
      """
      {}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down Right" in the plugin browser
    When the user starts the autoapply save while its result read is pending
    When the user file "claude-plugins.json" becomes unreadable
    When the pending browser read finishes
    Then the browser reports "Saved Autoapply." and "claude-plugins.json" without reload
    Then the "claude-plugins.local.json" file of the project scope sets autoapply to on and holds nothing else
    When the user repairs the unreadable configuration
    When the user presses "Escape Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User      ❯ Inherit      Inherit
      Project     Inherit      On
      Effective: On · [project] Local
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      """
    When the user presses "Escape Left Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      """
    Then the tab strip names "Messages (1)"
