Feature: Plugin TUI help

  Help lists browser keys and plugin states. Opening a command shows what it does without running it.

  Background:
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope

  Scenario: Help opens from Settings and returns to Help
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      ❯ Help
      Keys, plugin states and the command reference
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "bootstrap"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Help"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Help opens a reference from the current page
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space" in the plugin browser
    Then the plugin browser marks the row "[x] ○ app (available)  @tools  [project]"
    When the user types "?" in the plugin browser
    Then the plugin browser marks the row "bootstrap"
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Command help
      /claude:plugin browse
      Open the plugin browser with /claude:plugin or /claude:plugin browse.
      Takes no scope.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "browse"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "[x] ○ app (available)  @tools  [project]"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario Outline: Help describes every plugin and marketplace command
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the project scope are remembered
    When the files of the user scope are remembered
    When the user types "?" in the plugin browser
    Then the plugin browser marks the row "bootstrap"
    When the user presses "Down" <moves> times in the plugin browser
    Then the plugin browser marks the row "<command>"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser describes "/claude:plugin <usage>" with flags "<flags>"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "<command>"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the files of the project scope are unchanged
    Then the files of the user scope are unchanged

    Examples:
      | moves | command                   | usage                                                    | flags                                                                                  |
      | 0     | bootstrap                 | bootstrap                                                | none                                                                                   |
      | 1     | browse                    | browse                                                   | none                                                                                   |
      | 2     | list                      | list [<marketplace>]                                     | --installed --available --unavailable --partial --remote --enabled --disabled --json --data-size --scope user\|project         |
      | 3     | info                      | info <plugin>@<marketplace>                              | --fetch --scope user\|project                                                          |
      | 4     | search                    | search <term>...                                         | --installed --available --unavailable --partial --remote --limit <n> --scope user\|project |
      | 5     | install                   | install <plugin>[@<marketplace>] \| <git-address>                           | --map-model --partial --local --marketplace <source> --config KEY=VALUE --scope user\|project                 |
      | 6     | update                    | update [<plugin>@<marketplace> \| @<marketplace>]        | --map-model --partial --local --scope user\|project                                    |
      | 7     | fetch                     | fetch [<plugin>@<marketplace> \| @<marketplace>]         | --scope user\|project                                                                  |
      | 8     | reinstall                 | reinstall [<plugin>@<marketplace> \| @<marketplace>]     | --keep-data --local --scope user\|project                                              |
      | 9     | enable                    | enable <plugin>@<marketplace>                            | --local --scope user\|project                                                          |
      | 10    | disable                   | disable <plugin>@<marketplace> \| --all                   | --local --all --scope user\|project                                                          |
      | 11    | uninstall                 | uninstall <plugin>@<marketplace>                         | --keep-data --prune --local --scope user\|project                                      |
      | 12    | prune                     | prune                                                    | --dry-run --scope user\|project                                                        |
      | 13    | pending                   | pending                                                  | --scope user\|project                                                                  |
      | 14    | apply                     | apply                                                    | --scope user\|project                                                                  |
      | 15    | reset                     | reset                                                    | --keep-data --scope user\|project                                                      |
      | 16    | autoapply                 | autoapply [on\|off\|inherit]                             | --local --scope user\|project                                                          |
      | 17    | import                    | import                                                   | --scope user\|project                                                                  |
      | 18    | reload                    | reload                                                   | none                                                                                   |
      | 19    | marketplace add           | marketplace add <source>                                 | --local --sparse --scope user\|project                                                 |
      | 20    | marketplace remove        | marketplace remove <name>                                | --local --scope user\|project                                                          |
      | 21    | marketplace info          | marketplace info <name>                                  | --scope user\|project                                                                  |
      | 22    | marketplace list          | marketplace list                                         | --scope user\|project                                                                  |
      | 23    | marketplace update        | marketplace update [<name>]                              | --scope user\|project                                                                  |
      | 24    | marketplace autoupdate    | marketplace autoupdate [<name>]                          | --local --scope user\|project                                                          |
      | 25    | marketplace noautoupdate  | marketplace noautoupdate [<name>]                        | --local --scope user\|project                                                          |
      | 26    | manage                    | manage                                                   | none                                                                                   |
      | 27    | errors                    | errors                                                   | none                                                                                   |
      | 28    | configure                 | configure [<plugin>@<marketplace> [KEY=VALUE ...]]       | none                                                                                   |
      | 29    | help                      | help [marketplace\|search]                               | none                                                                                   |
      | 30    | marketplace help          | marketplace help                                         | none                                                                                   |

  Scenario: Help distinguishes flags from browser choices
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    When the user types "?" in the plugin browser
    When the user presses "Down" 6 times in the plugin browser
    Then the plugin browser marks the row "update"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser describes "/claude:plugin update [<plugin>@<marketplace> | @<marketplace>]" with flags "--map-model --partial --local --scope user|project"
    Then the plugin browser shows these rows:
      """
      ‹ Command help
      /claude:plugin update [<plugin>@<marketplace> | @<marketplace>]
      Installed → plugin → Update, or Ctrl+A for a group.
      --map-model
      Accepted, but has no effect: an agent runs on the model of its file
      --partial
      Allow unsupported components to be omitted. Unavailable plugins still cannot be installed.
      --local
      For one plugin, use Local. For a group, include only plugins declared in Local and their dependencies. Neither file changes.
      --scope user|project
      With no target, include both scopes. For one plugin or @<marketplace>, use the Project record if present, otherwise User.
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Help keeps the same command after rewrap
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user types "?" in the plugin browser
    When the user presses "Enter" in the plugin browser, which changes nothing
    When the user types "?" in the plugin browser, which changes nothing
    When the user turns the wheel up over the plugin browser, which changes nothing
    When the user turns the wheel down over the plugin browser
    When the user presses "PgDn PgUp Home" in the plugin browser
    When the user drags the scrollbar thumb to the end
    When the user clicks "marketplace update" in the plugin browser
    Then the plugin browser marks the row "marketplace update"
    When the user presses the pointer on "marketplace update"
    When the user releases the pointer on "marketplace list"
    Then the plugin browser marks the row "marketplace update"
    When the user presses the pointer on "marketplace update"
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user releases the pointer on "marketplace update"
    Then the plugin browser marks the row "marketplace update"
    When the user clicks "marketplace update" in the plugin browser
    Then the plugin browser describes "/claude:plugin marketplace update [<name>]" with flags "--scope user|project"
    Then the browser reports "refresh all marketplaces in both scopes when no name is given" and "use the Project record if present" without reload
    When the user types "?" in the plugin browser, which changes nothing
    When the user resizes pi's terminal to 59 columns and 20 rows
    Then the browser shows the resize message for 59 columns and 20 rows
    When the terminal sends enter and up to the hidden form
    When the user resizes pi's terminal to 100 columns and 32 rows
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "marketplace update"
    When the user presses "Up Enter" in the plugin browser
    Then the plugin browser describes "/claude:plugin marketplace list" with flags "--scope user|project"
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "marketplace list"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "○ app  @tools  [project]"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario Outline: Help returns to the original action
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "<keys>" in the plugin browser
    Then the plugin browser marks the row "<action>"
    When the user types "?" in the plugin browser
    Then the plugin browser marks the row "bootstrap"
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser describes "/claude:plugin browse" with flags "none"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "browse"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "<action>"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

    Examples:
      | keys                    | action             |
      | Enter                   | Install            |
      | Ctrl+F                  | [ ] Installed      |
      | Right Right             | tools [project]    |
      | Right Right Enter       | Browse plugins (1) |
      | Right Right Enter Enter | ○ app (available)  [project] |
      | Left Down               | Import             |
      | Left Down Enter Down    | Project            |
      | Left Down Down Enter    | All                |

  Scenario Outline: Help restores an empty tab
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "<keys>" in the plugin browser
    Then the plugin browser shows these rows:
      """
      <empty>
      """
    When the user types "?" in the plugin browser
    Then the plugin browser marks the row "bootstrap"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      <empty>
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

    Examples:
      | keys              | empty                                                |
      | Right             | No plugins installed. Install one from Browse.        |
      | Right Right Right | No pending changes. Configuration edits appear here. |
      | Left Left         | No messages. Operation results appear here.          |

  Scenario: Help leaves a typed or pasted question mark in its field
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "a?" in the plugin browser
    Then the search field shows "a?|"
    When the user presses "Left" in the search field
    When the user pastes "b?\u000d" in the plugin browser
    Then the search field shows "ab?|?"
    When the user presses "Ctrl+K" in the search field
    Then the search field shows "ab?|"
    When the user presses "Escape Escape Ctrl+F" in the plugin browser
    When the user types "t?" in the plugin browser
    When the user pastes "o?\u000d" in the plugin browser
    Then the search field shows "t?o?|"
    When the user presses "Ctrl+Y" in the search field
    Then the search field shows "t?o??|"
    When the user presses "Escape Escape Escape Right Right Ctrl+N" in the plugin browser
    When the user types "local?" in the plugin browser
    When the user pastes "path?\u000d" in the plugin browser
    Then the source field shows "local?path?|"
    When the user presses "Escape" in the plugin browser
    When the user types "?" in the plugin browser
    Then the plugin browser marks the row "bootstrap"
    When the user types "\u0004\u0004" in the plugin browser, which changes nothing
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
