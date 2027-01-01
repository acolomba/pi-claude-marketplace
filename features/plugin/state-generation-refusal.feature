Feature: Plugin state generation refusal

  While either scope holds a generation this release does not read, every command but reset,
  help, and reload refuses, names the scope and the reset, and changes nothing (GEN-03). A record
  rewritten with a schema version this release does not read stands in for another release's scope.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario Outline: Browse refuses an old scope until Reset and reload
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | keep | 2.0.0   |
    Given the marketplace "tools" is added to the <healthy> scope
    Given the user has run "/claude:plugin install keep@tools --scope <healthy>"
    Given the plugin "keep@tools" has written the file "notes.txt" with the text "Leave this alone." to its data directory in the <healthy> scope
    Given the marketplace "fixtures" is added to the <old> scope
    Given the user has run "/claude:plugin install demo@fixtures --scope <old>"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Keep this." to its data directory in the <old> scope
    Given what the <old> scope holds is remembered before the reset
    Given the user has deleted the installed skills of "demo@fixtures" in the <old> scope
    Given the installation record of the <old> scope is rewritten as release "0.23.0" wrote it
    Given the browser terminal loads the plugin registry probe
    Given the running pi has no skill "demo-skill"
    Given the files of the <old> scope are remembered
    Given the files of the <healthy> scope are remembered
    When the user types "<command>" in pi's terminal and presses "Enter"
    Then pi's terminal shows this startup warning and refusal before the reset:
      """
      Warning: <old> scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset --scope <old> --keep-data to rebuild it.
      Error: <old> scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset --scope <old> --keep-data to rebuild it.
      """
    Then the plugin picker is closed without a duplicate notice
    Then the files of the <old> scope are unchanged
    Then the files of the <healthy> scope are unchanged
    When the user types "/claude:plugin reset --scope <old> --keep-data" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [<old>] (added)
        ● demo v1.0.0 (installed) {data kept}

      Reset: 2 successes

      /reload to pick up changes
      """
    Then the <old> scope holds what it held before the reset
    Then the data directory of "demo@fixtures" in the <old> scope holds these files:
      | file      | text       |
      | notes.txt | Keep this. |
    Then the running pi has no skill "demo-skill"
    When the user reloads pi in the same terminal after the reset
    Then the running pi has the skill "demo-skill"
    When the user opens the plugin picker with "<command>" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● demo (installed)  @fixtures  [<old>]
      ● keep (installed)  @tools  [<healthy>]
      1\u20132 of 2
      """
    Then the files of the <healthy> scope are unchanged

    Examples:
      | command               | old     | healthy |
      | /claude:plugin        | project | user    |
      | /claude:plugin browse | project | user    |
      | /claude:plugin        | user    | project |
      | /claude:plugin browse | user    | project |

  Scenario Outline: Browse recovery leaves an unknown record untouched
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Keep this." to its data directory in the project scope
    Given what the project scope holds is remembered before the reset
    Given the installation record of the project scope is rewritten with <version>
    Given the files of the project scope are remembered
    When the user runs "<command>" in pi's terminal
    Then pi's terminal shows this startup warning and refusal before the reset:
      """
      Warning: project scope skipped: this release does not read its state.json (schema version <found>). A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope project --keep-data to rebuild it.
      Error: project scope refused: this release does not read its state.json (schema version <found>), so nothing was changed. A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope project --keep-data to rebuild it.
      """
    Then the plugin picker is closed without a duplicate notice
    Then the files of the project scope are unchanged
    When the user runs "/claude:plugin reset --scope project --keep-data"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                             | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again with --keep-data | false           |       |                  |
    Then the files of the project scope are unchanged
    When the user moves the project installation record to the home folder before the reset
    When the user types "/claude:plugin reset --scope project --keep-data" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project] (added)
        ● demo v1.0.0 (installed) {data kept}

      Reset: 2 successes

      /reload to pick up changes
      """
    Then the reset has left the project installation record in the home folder unchanged
    Then the project scope holds what it held before the reset
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text       |
      | notes.txt | Keep this. |

    Examples:
      | command               | version                                      | found                  |
      | /claude:plugin        | a schema version this release does not read  | {newer schema version} |
      | /claude:plugin browse | a schema version this release does not read  | {newer schema version} |
      | /claude:plugin        | a nonnumeric schema version before the reset | unknown                |
      | /claude:plugin browse | a nonnumeric schema version before the reset | unknown                |

  Scenario Outline: Browse recovery leaves corrupt json untouched until the user moves it aside
    Given the marketplace "fixtures" is added to the <scope> scope
    Given the user has run "/claude:plugin install demo@fixtures --scope <scope>"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Keep this." to its data directory in the <scope> scope
    Given what the <scope> scope holds is remembered before the reset
    Given the user has deleted the installed skills of "demo@fixtures" in the <scope> scope
    Given the installation record of the <scope> scope is not valid json
    Given the browser terminal loads the plugin registry probe
    Given the running pi has no skill "demo-skill"
    Given the files of the <scope> scope are remembered
    When the user resizes pi's terminal to 400 columns and 40 rows
    When the user types "<command>" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      Error: A plugin operation has failed.

      ● (browse) [<scope>]
        ⊘ (browse) (failed)
          cause: Invalid JSON in state.json. Move it aside, then run /claude:plugin reset --scope <scope> --keep-data.
      """
    Then the plugin picker is closed without a duplicate notice
    Then the files of the <scope> scope are unchanged
    When the user runs "/claude:plugin reset --scope <scope> --keep-data"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons     | scope | cause chain                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | state.json       | <scope>              | failed             | unparseable         | state.json@state.json | state.json | failed | unparseable | <scope>  | state.json at state.json is not valid JSON: Expected property name or '}' in JSON at position 1 (line 1 column 2); move state.json aside, then run /claude:plugin reset again with --keep-data | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the files of the <scope> scope are unchanged
    When the user moves the <scope> installation record to the home folder before the reset
    When the user runs "/claude:plugin reset --scope <scope> --keep-data"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons   | scope | version |
      | fixtures         | <scope>              | added              | demo@fixtures | demo | installed | data kept | <scope>  | 1.0.0   |
    Then the reset has left the <scope> installation record in the home folder unchanged
    Then the <scope> scope holds what it held before the reset
    Then the data directory of "demo@fixtures" in the <scope> scope holds these files:
      | file      | text       |
      | notes.txt | Keep this. |

    Examples:
      | scope   | command               |
      | user    | /claude:plugin        |
      | project | /claude:plugin        |
      | user    | /claude:plugin browse |
      | project | /claude:plugin browse |

  Scenario: Listing refuses while the project scope is of another generation and changes nothing (GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin list"
    Then the command reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-refused | error    | false        | project | {newer schema version} |
    Then the files of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged

  Scenario Outline: The command "<command>" refuses while the project scope is of another generation and changes nothing (GEN-03)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin <command>"
    Then the command reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-refused | error    | false        | project | {newer schema version} |
    Then the files of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged
    Then the command result contains no absolute sandbox path

    Examples:
      | command                                      |
      | ls                                           |
      | info demo@fixtures                           |
      | search demo                                  |
      | install demo@fixtures --scope project        |
      | uninstall demo@fixtures --scope project      |
      | update                                       |
      | fetch demo@fixtures                          |
      | reinstall demo@fixtures                      |
      | enable demo@fixtures                         |
      | disable demo@fixtures                        |
      | configure demo@fixtures mode=slow            |
      | prune                                        |
      | pending                                      |
      | apply                                        |
      | autoapply                                    |
      | autoapply inherit                            |
      | autoapply inherit --scope project --local    |
      | autoapply --local --scope project inherit    |
      | import                                       |
      | browse                                       |
      | bootstrap                                    |
      | marketplace add {home}/marketplaces/tools    |
      | marketplace remove fixtures                  |
      | marketplace list                             |
      | marketplace info fixtures                    |
      | marketplace update fixtures                  |
      | marketplace autoupdate fixtures              |
      | marketplace noautoupdate fixtures            |

  Scenario: A project command refuses while the user scope is of another generation and names the user scope (GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the installation record of the user scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin list --scope project"
    Then the command reports these results:
      | kind                     | severity | needs reload | scope | found                  |
      | state-generation-refused | error    | false        | user  | {newer schema version} |
    Then the files of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: A command refuses once for each scope of another generation, project first (GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the installation record of the user scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin list"
    Then the command reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-refused | error    | false        | project | {newer schema version} |
      | state-generation-refused | error    | false        | user    | {newer schema version} |
    Then the files of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: Help still answers while the project scope is of another generation (GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    When the user runs "/claude:plugin help"
    Then the result has these fields:
      | kind         | usage-info                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
      | severity     | info                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
      | needs reload | false                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
      | usage        | Usage: /claude:plugin <bootstrap\|install\|uninstall\|prune\|update\|fetch\|reinstall\|list\|ls\|info\|search\|pending\|apply\|reset\|autoapply\|enable\|disable\|configure\|config\|import\|browse\|manage\|errors\|reload\|marketplace\|market\|help> ...\n  bootstrap                                          add anthropics/claude-plugins-official to user scope\n  install <plugin>[@<marketplace>] [--marketplace <source>] \| <git-address> [--scope user\|project]\n  uninstall <plugin>@<marketplace> [--scope user\|project] [--keep-data] [--local] [--prune]\n  prune [--scope user\|project] [--dry-run]\n  update [<plugin>@<marketplace> \| @<marketplace>] [--scope user\|project]\n  fetch [<plugin>@<marketplace> \| @<marketplace>] [--scope user\|project]\n  reinstall [<plugin>@<marketplace> \| @<marketplace>] [--scope user\|project] [--keep-data]\n  list [<marketplace>] [--scope user\|project]   (alias: ls)\n  info <plugin>@<marketplace> [--scope user\|project]\n  search <term>... [--scope user\|project]\n  pending [--scope user\|project]\n  apply [--scope user\|project]\n  reset [--scope user\|project] [--keep-data]\n  autoapply [on\|off\|inherit] [--scope user\|project] [--local]\n  enable <plugin>@<marketplace> [--scope user\|project] [--local]\n  disable <plugin>@<marketplace> \| --all [--scope user\|project] [--local]\n  configure [<plugin>@<marketplace> [KEY=VALUE ...]]   (alias: config)\n  import [--scope user\|project]\n  browse\n  manage\n  errors\n  reload                                             activate pending plugin changes in the current session\n  marketplace <add\|remove\|rm\|list\|ls\|info\|update\|autoupdate\|noautoupdate> ...   (alias: market)\n  help [marketplace\|search] |

  Scenario: Reload still runs while the project scope is of another generation (GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reload"
    Then the command reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | reload-started           | info     | false        |         |                        |
      | state-generation-skipped | warning  | false        | project | {newer schema version} |
    Then the files of the project scope are unchanged

  Scenario: Marketplace help still answers while the project scope is of another generation (GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    When the user runs "/claude:plugin marketplace help"
    Then the result has these fields:
      | kind         | usage-info                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | severity     | info                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
      | needs reload | false                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
      | usage        | Usage: /claude:plugin marketplace <add\|remove\|rm\|list\|ls\|info\|update\|autoupdate\|noautoupdate> ...\n  add <source> [--scope user\|project] [--local] [--sparse <paths...>]\n  remove <name> [--scope user\|project] [--local]   (alias: rm)\n  list [--scope user\|project]                      (alias: ls)\n  info <name> [--scope user\|project]\n  update [<name>] [--scope user\|project]\n  autoupdate [<name>] [--scope user\|project] [--local]\n  noautoupdate [<name>] [--scope user\|project] [--local] |

  Scenario: A command refuses while the project scope holds what release 0.23.0 wrote and changes nothing (GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the files of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin list"
    Then the command reports these results:
      | kind                     | severity | needs reload | scope   | found |
      | state-generation-refused | error    | false        | project | 3     |
    Then the files of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: Pi's terminal shows the refusal, which names the reset (GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    When the user runs "/claude:plugin list" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Error: project scope refused: this release does not read its state.json (schema version 3), so nothing was changed.
      Run /claude:plugin reset --scope project --keep-data to rebuild it.
      """

  Scenario: Pi's terminal shows the refusal for a project scope that a newer release wrote, which moves state.json aside before the reset (GEN-03, D-NBC-05)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    When the user runs "/claude:plugin list" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Error: project scope refused: this release does not read its state.json (schema version {newer schema version}), so nothing was changed. A
      newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope project --keep-data to
      rebuild it.
      """

  Scenario: The list tool returns the refusal to the model while the project scope holds what release 0.23.0 wrote (GEN-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the scripted model plays these steps:
      | reply                  | tool                       | arguments |
      |                        | pi_claude_marketplace_list | {}        |
      | The scope was refused. |                            |           |
    When the user prompts "Which marketplaces are set up?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                  |
      | 1    | user        | Which marketplaces are set up?                                                                                                                                                        |
      | 2    | user        | Which marketplaces are set up?                                                                                                                                                        |
      | 2    | assistant   | tool call pi_claude_marketplace_list {}                                                                                                                                               |
      | 2    | tool result | pi_claude_marketplace_list failed: project scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset --scope project --keep-data to rebuild it. |

  Scenario: After a reset, a command runs again in a scope that release 0.23.0 left (GEN-03, D-NBC-05)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the user has run "/claude:plugin reset --scope project"
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope has schema version 4

  Scenario: Pi's terminal shows the refusals for a project scope and a user scope that release 0.23.0 left, and the project refusal names the reset of both scopes (GEN-03, D-NBC-01)
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the installation record of the user scope is rewritten as release "0.23.0" wrote it
    When the user runs "/claude:plugin list" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Error: project scope refused: this release does not read its state.json (schema version 3), so nothing was changed.
      Run /claude:plugin reset --keep-data to rebuild it.

      Error: user scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run
      /claude:plugin reset --scope user --keep-data to rebuild it.
      """
