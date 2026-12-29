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
      Reload now
      Reload Pi even when no plugin changes are pending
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
      Esc back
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
      Reload now
      Reload Pi even when no plugin changes are pending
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
      Reload now
      Reload Pi even when no plugin changes are pending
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
