Feature: Plugin TUI entry

  Both ways to open the browser require an interactive terminal and no arguments.
  Isolated Pi sessions exercise the terminal, RPC, JSON and print modes.

  Scenario: Browse hides an invalid project hosted source
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" has the stored hosted source "https://example.test/org's/catalog?token=demo" in the project scope
    Given both scopes' declarations and staged files are remembered
    When the user runs "/claude:plugin browse" in pi's terminal
    Then the terminal has exposed no source credentials
    Then pi's terminal shows this result of the command:
      """
      Error: A plugin operation has failed.

      ● (browse) [project]
        ⊘ (browse) (failed)
          cause: Invalid marketplace source in state.json.
      """
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

  Scenario: Browse hides an invalid user url source
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" has the stored url source "ftp://example.test/org's/catalog.git?token=private" in the user scope
    Given both scopes' declarations and staged files are remembered
    When the user runs "/claude:plugin browse" in pi's terminal
    Then the terminal has exposed no source credentials
    Then pi's terminal shows this result of the command:
      """
      Error: A plugin operation has failed.

      ● (browse) [user]
        ⊘ (browse) (failed)
          cause: Invalid marketplace source in state.json.
      """
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

  Scenario: Browsing outside the terminal UI is refused with a pointer to list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin browse"
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in rpc mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |
    Then the result identifies the browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: The plugin command with no subcommand is refused as browse outside the terminal UI
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin"
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in rpc mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |
    Then the result identifies the browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Browse with an argument is rejected
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin browse extra"
    Then the result has these fields:
      | kind         | usage-error                  |
      | severity     | error                        |
      | needs reload | false                        |
      | message      | browse takes no arguments.   |
      | usage        | Usage: /claude:plugin browse |
    Then the result identifies the browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: JSON mode directs both browser commands to list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin" in pi's json mode
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in json mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |
    Then the result identifies the browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    When the user notes the browse invocation id
    When the user runs "/claude:plugin browse" in pi's json mode
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in json mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |
    Then the result identifies a new browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Print mode leaves both browser commands silent
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin" in pi's print mode
    Then pi's print mode exits with code 0 and prints nothing
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    When the user runs "/claude:plugin browse" in pi's print mode
    Then pi's print mode exits with code 0 and prints nothing
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario Outline: The terminal rejects browse arguments before opening the browser
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin browse <arguments>" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Error: <message>

      Usage: /claude:plugin browse
      """
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

    Examples:
      | arguments     | message                    |
      | extra         | browse takes no arguments. |
      | --scope user  | Unknown flag: "--scope".   |
      | extra --bogus | Unknown flag: "--bogus".   |

  Scenario Outline: Noninteractive browse rejects arguments before opening the browser
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin browse <arguments>" in pi's <mode> mode
    Then pi's <mode> mode reports this browse argument rejection:
      """
      <message>
      """
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

    Examples:
      | mode  | arguments | message                    |
      | json  | extra     | browse takes no arguments. |
      | json  | --bogus   | Unknown flag: "--bogus".   |
      | print | extra     |                            |
      | print | --bogus   |                            |
