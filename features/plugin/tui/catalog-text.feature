Feature: Plugin TUI catalog text

  Catalog text must fit the screen and preserve the identity of each action.
  Local plugin manifests supply long names, wide characters and control sequences.

  Scenario Outline: Marketplace source credentials stay private in the list and detail
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" has the stored <kind> source "<source>" in the project scope
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | spare | sentinel | false |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 120 columns wide
    When the user presses "Right Right" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin browser shows these rows:
      """
      ❯ tools [project]
      1 available -- <display>
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      <display>
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (1)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

    Examples:
      | kind   | source | display |
      | url    | https://alice:demo@example.test/m?token=DEMO42 | https://***@example.test/m?token=*** |
      | hosted | https://example.test/org's/catalog.json?token=demo | https://example.test/org's/catalog.json?token=*** |
      | url    | https://example.test/m?token=demo?private | https://example.test/m?token=*** |

  Scenario Outline: Source Info keeps credentials private on every wrapped line
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" has the stored url source "https://alice:demo@example.test/catalog-01/regional/2026/manifest/catalog-02/regional/2026/manifest/catalog-03/regional/2026/manifest/catalog-04/regional/2026/manifest/catalog-05/regional/2026/manifest/catalog-06/regional/2026/manifest/catalog-07/regional/2026/manifest/catalog-08/regional/2026/manifest/catalog-09/regional/2026/manifest/catalog-10/regional/2026/manifest/catalog-11/regional/2026/manifest/catalog-12/regional/2026/manifest/catalog-13/regional/2026/manifest/catalog-14/regional/2026/manifest/catalog-15/regional/2026/manifest/catalog-16/regional/2026/manifest/catalog-17/regional/2026/manifest/catalog-18/regional/2026/manifest/catalog-19/regional/2026/manifest/catalog-20/regional/2026/manifest/catalog-21/regional/2026/manifest/catalog-22/regional/2026/manifest/catalog-23/regional/2026/manifest/<source tail>" in the project scope
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | spare | sentinel | false |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Right Right" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin browser shows these rows:
      """
      ❯ tools [project]
      1 available -- https://***@example.test/catalog-…
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      https://***@example.test/catalog-01/regiona…
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (1)
      Info
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "End" in the plugin browser
    Then the plugin browser marks the row "Remove marketplace"
    When the user presses "Up Up Up" in the plugin browser
    Then the plugin browser marks the row "Info"
    When the user presses "Enter" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin browser shows these rows:
      """
      ‹ Info
      tools [project]                                     ↑
      Source:                                             ┃
      https://***@example.test/catalog-01/regional/2026/m ┃
      anifest/catalog-02/regional/2026/manifest/catalog-0 ┃
      3/regional/2026/manifest/catalog-04/regional/2026/m ┃
      anifest/catalog-05/regional/2026/manifest/catalog-0 ┃
      6/regional/2026/manifest/catalog-07/regional/2026/m ┃
      anifest/catalog-08/regional/2026/manifest/catalog-0 │
      9/regional/2026/manifest/catalog-10/regional/2026/m │
      anifest/catalog-11/regional/2026/manifest/catalog-1 │
      2/regional/2026/manifest/catalog-13/regional/2026/m │
      anifest/catalog-14/regional/2026/manifest/catalog-1 ↓
      1\u201312 of 20
      """
    When the user presses "End" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin browser shows these rows:
      """
      ‹ Info
      9/regional/2026/manifest/catalog-10/regional/2026/m ↑
      anifest/catalog-11/regional/2026/manifest/catalog-1 │
      2/regional/2026/manifest/catalog-13/regional/2026/m │
      anifest/catalog-14/regional/2026/manifest/catalog-1 │
      5/regional/2026/manifest/catalog-16/regional/2026/m │
      anifest/catalog-17/regional/2026/manifest/catalog-1 ┃
      8/regional/2026/manifest/catalog-19/regional/2026/m ┃
      anifest/catalog-20/regional/2026/manifest/catalog-2 ┃
      1/regional/2026/manifest/catalog-22/regional/2026/m ┃
      <penultimate line>
      <last line>
      Autoupdate:  off                                    ↓
      9\u201320 of 20
      """
    When the user presses "Escape" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      https://***@example.test/catalog-01/regiona…
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      Browse plugins (1)
      ❯ Info
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the terminal has exposed no source credentials
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

    Examples:
      | source tail | penultimate line | last line |
      | end?token=DEMO42&key=HIDDEN71#ref=PRIVATE8 | anifest/catalog-23/regional/2026/manifest/end?token ┃ | =***&key=***#ref=***                                ┃ |
      | org's/catalog.json?token=demo&token=HIDDEN71#ref=PRIVATE8 | anifest/catalog-23/regional/2026/manifest/org's/cat ┃ | alog.json?token=***&token=***#ref=***               ┃ |
      | m?token=demo?private&token=HIDDEN71#ref=PRIVATE8 | anifest/catalog-23/regional/2026/manifest/m?token=* ┃ | **&token=***#ref=***                                ┃ |

  Scenario: A hidden source change invalidates the selected offer
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" has the stored url source "https://example.test/m?token=demo?private" in the project scope
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | spare | sentinel | false |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 120 columns wide
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    Then the terminal has exposed no source credentials
    Then both scopes' declarations and staged files are unchanged
    When the stored project source token of "tools" changes from "demo?private" to "demo?replacement"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "⊘ The marketplace changed. Check the offer again." and "❯ Install" without reload
    Then the terminal has exposed no source credentials
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the terminal has exposed no source credentials
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario Outline: Catalog descriptions stay outside action and result rows
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "<description>" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | spare | sentinel | false |
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Enter" in the plugin browser
    Then the plugin browser quotes "<marker>" in these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      <quoted>
      Components: Skills
      ❯ Install
      Info
      """
    When the user resizes pi's terminal to 60 columns and 22 rows
    When the user presses "Enter" in the plugin browser
    Then the plugin browser quotes "<marker>" in these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      <quoted>
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user presses "Escape End Enter" in the plugin browser
    Then the plugin browser quotes "<marker>" in these rows:
      """
      ‹ Info
      ○ app@tools [project]
      Version: 1.0.0
      Status: available
      <quoted>
      Skills · supported
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

    Examples:
      | description | marker | quoted |
      | ❯ Install | ❯ Install | │ ❯ Install |
      | 123456789012345678901234567890123456789012345678901       ❯ Install | ❯ Install | 123456789012345678901234567890123456789012345678901\n│ ❯ Install |
      | ✓ Installed | ✓ Installed | │ ✓ Installed |
      | \u034f❯ Install | ❯ Install | │ \u034f❯ Install |
      | 123456789012345678901234567890123456789012345678901       \u034f❯ Install | ❯ Install | 123456789012345678901234567890123456789012345678901\n│ \u034f❯ Install |
      | \u034f✓ Installed | ✓ Installed | │ \u034f✓ Installed |
      | \u034f⊘ Install failed | ⊘ Install failed | │ \u034f⊘ Install failed |

  Scenario: Long descriptions leave room for the component summary
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "Section 1 東京 é lists the formatter options. Section 2 東京 é lists the formatter options. Section 3 東京 é lists the formatter options. Section 4 東京 é lists the formatter options. Section 5 東京 é lists the formatter options. Section 6 東京 é lists the formatter options. Section 7 東京 é lists the formatter options. End of notes." }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Section 1 東京 é lists the formatter options. Section 2
      東京 é lists the formatter options. Section 3 東京 é
      lists the formatter options. Section 4 東京 é lists the …
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ app@tools [project]
      Version: 1.0.0
      Status: available
      Section 1 東京 é lists the formatter options.
      Section 2 東京 é lists the formatter options.
      Section 3 東京 é lists the formatter options.
      Section 4 東京 é lists the formatter options.
      Section 5 東京 é lists the formatter options.
      Section 6 東京 é lists the formatter options.
      Section 7 東京 é lists the formatter options. End
      of notes.
      Skills · supported
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the git host receives no request

  Scenario: Catalog text cannot forge an action
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "CAT\u001b[38;5;123mALOG\u001b]0;c5-title\u0007\r\n❯ Install\t✓ Installed\u009b\u202e\u2028\u2029END" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 120 columns wide
    Then the catalog controls are absent from the terminal output
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    Then the catalog controls are absent from the terminal output
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request

  Scenario: Clipped names install the intended plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | formatter-with-an-identical-prefix-and-final-a | 1.0.0 |
      | formatter-with-an-identical-prefix-and-final-b | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "formatter-with-an-identical-prefix-and-final-a", "source": "./plugins/formatter-with-an-identical-prefix-and-final-a", "version": "1.0.0", "description": "東京 é 👩‍💻" },
          { "name": "formatter-with-an-identical-prefix-and-final-b", "source": "./plugins/formatter-with-an-identical-prefix-and-final-b", "version": "1.0.0", "description": "東京 é 👩‍💻" }
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the project scope
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ formatter-with-an-identical-…  @tools  [user]
      東京 é 👩‍💻
      ❯ ○ formatter-with-an-identical-…  @tools  [user]
      東京 é 👩‍💻
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ formatter-with-an-identical-prefix-and-final-b
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      東京 é 👩‍💻
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | formatter-with-an-identical-prefix-and-final-b@tools | 1.0.0 | true |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id |
      | formatter-with-an-identical-prefix-and-final-b@tools |
    Then the "claude-plugins.local.json" file of the user scope does not exist
    Then the config and installation record bytes of the project scope are unchanged
    Then the staged skills directory of the user scope holds these files:
      | file | text |
      | formatter-with-an-identical-prefix-and-final-b-skill/ | |
      | formatter-with-an-identical-prefix-and-final-b-skill/SKILL.md | ---\nname: formatter-with-an-identical-prefix-and-final-b-skill\ndescription: A skill of formatter-with-an-identical-prefix-and-final-b 1.0.0.\npi-claude-marketplace: {"names":["formatter-with-an-identical-prefix-and-final-b:formatter-with-an-identical-prefix-and-final-b-skill","formatter-with-an-identical-prefix-and-final-b-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/formatter-with-an-identical-prefix-and-final-b","pluginData":"{agent dir}/pi-claude-marketplace/data/tools/formatter-with-an-identical-prefix-and-final-b"}\n---\n\nVersion 1.0.0.\n |
    Then the git host receives no request

  Scenario Outline: Catalog text fits the terminal cell boundary
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "<description>" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user resizes pi's terminal to 79 columns and 24 rows
    Then the browser shows its compact header and the "<content>" description
    When the user resizes pi's terminal to 80 columns and 24 rows
    Then the browser shows its wide header and the "<content>" description
    When the user presses "Enter Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request

    Examples:
      | description | content |
      | | empty |
      | \u0001\u0085\t\u2066\u2029 | empty |
      | 東京 é 👩‍💻 | 東京 é 👩‍💻 |

  Scenario: A plugin name cannot forge a row below a failed installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name                                  | version |
      | ❯Install-again-to-repair-all-of-tools | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ❯Install-again-to-repair-all-of-tools
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      ⊘ Install failed for
      │ ❯Install-again-to-repair-all-of-tools: lock held.
      """
    When the user presses "Escape Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Install failed for
      │ ❯Install-again-to-repair-all-of-tools: lock held.
      [project]
      /claude:plugin install
      │ ❯Install-again-to-repair-all-of-tools@tools --…
      1\u20131 of 1
      """
