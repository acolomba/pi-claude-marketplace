Feature: Plugin command completion

  Protects what Enter and Tab do to a /claude:plugin command typed in pi's terminal, where a menu
  offers its arguments. A local marketplace stands in for a published one.

  Scenario Outline: Enter runs a complete command as typed (TC-10)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types "/claude:plugin <command>" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      <result>
      """

    Examples:
      | command                | result                                                                                                                                                                                                |
      | autoapply              | Autoapply: off (default)\n\nclaude-plugins.json [user]: not set\nclaude-plugins.local.json [user]: not set\nclaude-plugins.json [project]: not set\nclaude-plugins.local.json [project]: not set |
      | autoapply inherit      | Autoapply: off (default)\n\nclaude-plugins.json [user]: not set                                                                                                                                       |
      | update                 | Plugin update: nothing to update                                                                                                                                                                      |
      | reinstall              | ● fixtures [project]\n  ● demo v1.0.0 (reinstalled)\n\nPlugin reinstall: 1 success\n\n/reload to pick up changes                                                                                      |
      | list                   | ● fixtures [project]\n  ● demo v1.0.0 (installed)\n\nPlugin list: 1 success                                                                                                                           |
      | marketplace update     | ● fixtures [project] (skipped) {up-to-date}\n\nMarketplace update: 1 success                                                                                                                          |
      | marketplace autoupdate | ● fixtures [project] <autoupdate>\n\nMarketplace autoupdate: 1 success                                                                                                                                |
      | info demo@fixtures     | ● fixtures [project] <no autoupdate>\n  ● demo v1.0.0 (installed)\n    skills: demo-skill                                                                                                             |

  Scenario: Enter finishes a partly typed argument and does not run the command
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" is added to the project scope
    When the user types "/claude:plugin list fix" in pi's terminal and presses "Enter"
    Then pi's terminal waits with "/claude:plugin list fixtures" typed and no menu

  Scenario: Tab offers the arguments of a command that can run without one (TC-10)
    When the user types "/claude:plugin autoapply" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin autoapply" typed and a menu of these arguments:
      | argument |
      | on       |
      | off      |
      | inherit  |

  Scenario: Tab completes inherit and Enter clears only Project Local
    Given a config in scope project and layer base, with this text:
      """
      { "autoapply": false }
      """
    Given a config in scope project and layer local, with this text:
      """
      { "autoapply": true, "future": "kept" }
      """
    Given the config bytes of the user scope are remembered
    When the user types "/claude:plugin autoapply --scope project --local inh" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin autoapply --scope project --local inherit" typed and no menu
    When the user types "" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      Autoapply: off (claude-plugins.json [project])

      claude-plugins.local.json [project]: not set
      """
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      {
        "future": "kept"
      }

      """
    Then the "claude-plugins.json" file of the project scope holds this text:
      """
      { "autoapply": false }
      """
    Then the config bytes of the user scope are unchanged

  Scenario: Tab inserts the only argument a command can take
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" is added to the project scope
    When the user types "/claude:plugin list" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin list fixtures" typed and no menu

  Scenario: Enter runs a command as typed after Tab opened its menu (TC-10)
    When the user types "/claude:plugin autoapply" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin autoapply" typed and a menu of these arguments:
      | argument |
      | on       |
      | off      |
      | inherit  |
    When the user types " off --scope project" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      Set autoapply to off in claude-plugins.json [project].

      Autoapply: off (claude-plugins.json [project])

      claude-plugins.json [project]: off
      """

  Scenario: Tab completes a pasted command after an earlier menu was closed (TC-10)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" is added to the project scope
    When the user types "/claude:plugin autoapply" in pi's terminal and presses "Tab"
    When the user types "" in pi's terminal and presses "Escape"
    Then pi's terminal waits with "/claude:plugin autoapply" typed and no menu
    When the user replaces the line with "/claude:plugin list" by pasting in pi's terminal
    When the user types "" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin list fixtures" typed and no menu

  Scenario: Tab offers only the installed plugins with options after configure (D-PO3-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | other | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install other@fixtures --scope project"
    When the user types "/claude:plugin configure" in pi's terminal and presses "Escape"
    When the user types "" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin configure demo@fixtures" typed and no menu

  Scenario: Tab keeps the config alias when it completes a plugin and an option key
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "Access token.", "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types "/claude:plugin config" in pi's terminal and presses "Escape"
    When the user types "" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin config demo@fixtures" typed and no menu
    When the user types "to" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin config demo@fixtures token=" typed and no menu

  Scenario: Enter opens Configure for a plugin and saves directly with a value (D-PO3-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types "/claude:plugin configure demo@fixtures" in pi's terminal and presses "Enter"
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Mode (mode) · optional, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close
    When the user types "/claude:plugin configure demo@fixtures mode=slow" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """

  Scenario: Tab offers --config after a plugin to install (D-PO3-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user types "/claude:plugin install demo@fixtures --" in pi's terminal and presses "Escape"
    When the user types "" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin install demo@fixtures --" typed and a menu of these arguments:
      | argument                                                                                                             |
      | --scope                         Scope: user or project                                                               |
      | --map-model                     Accepted, but has no effect: an agent runs on the model of its file                  |
      | --partial                       Install over collisions and unsupported components (not unavailable)                 |
      | --local                         Write to the local config (claude-plugins.local.json), not the base config (claude-p |
      | --config                        Set an option of the plugin, KEY=VALUE                                               |

  Scenario: After --config completion offers nothing, and Enter runs a complete install line as typed (D-PO3-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user types "/claude:plugin install demo@fixtures --config " in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin install demo@fixtures --config" typed and no menu
    When the user types "mode=slow" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (installed)

      Configuration saved.

      /reload to pick up changes
      """

  Scenario: Before the plugin too, completion offers nothing after --config, and Enter runs the complete line (D-PO3-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user types "/claude:plugin install --config " in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin install --config" typed and no menu
    When the user types "mode=slow demo@fixtures" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (installed)

      Configuration saved.

      /reload to pick up changes
      """

  Scenario: Tab after an option value of install keeps the value as typed (D-PO3-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" is added to the user scope
    When the user types '/claude:plugin install demo@fixtures --config mode="a  b" --pa' in pi's terminal and presses "Escape"
    When the user types "" in pi's terminal and presses "Tab"
    Then pi's terminal waits with '/claude:plugin install demo@fixtures --config mode="a  b" --partial' typed and no menu

  Scenario: Tab after an option value of install completes the plugin (D-PO3-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    When the user types "/claude:plugin install --config mode=slow de" in pi's terminal and presses "Escape"
    When the user types "" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin install --config mode=slow demo@fixtures" typed and no menu

  Scenario: Tab offers the option keys of a plugin, sensitive ones too, and nothing after the equals sign (D-PO4-03, D-PO3-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The URL.", "required": true },
          "token": { "type": "string", "title": "API token", "description": "The token.", "sensitive": true, "default": "dummy-value-7" },
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "default": 3 }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types "/claude:plugin configure demo@fixtures " in pi's terminal and presses "Escape"
    When the user types "" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin configure demo@fixtures" typed and a menu of these arguments:
      | argument |
      | url=     |
      | token=   |
      | depth=   |
    When the user types "to" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin configure demo@fixtures token=" typed and no menu
    When the user types "dummy" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin configure demo@fixtures token=dummy" typed and no menu

  Scenario: Tab leaves out a key that stands on the line and keeps the typed value (D-PO3-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "model": { "type": "string", "title": "Model", "description": "The model.", "default": "small" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types '/claude:plugin configure demo@fixtures mode="a  b" mo' in pi's terminal and presses "Escape"
    When the user types "" in pi's terminal and presses "Tab"
    Then pi's terminal waits with '/claude:plugin configure demo@fixtures mode="a  b" model=' typed and no menu

  Scenario Outline: Tab offers no scope value for commands without a scope
    When the user types "/claude:plugin <command> --scope p" in pi's terminal and presses "Tab"
    Then pi's terminal waits with "/claude:plugin <command> --scope p" typed and no menu

    Examples:
      | command          |
      | bootstrap        |
      | browse           |
      | reload           |
      | help             |
      | configure        |
      | marketplace help |
      | market help      |
