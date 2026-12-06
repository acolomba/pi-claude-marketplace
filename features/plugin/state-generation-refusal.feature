Feature: Plugin state generation refusal

  While either scope holds a generation this release does not read, every command but reset,
  help, and reload refuses, names the scope and the reset, and changes nothing (GEN-03). A record
  rewritten with a schema version this release does not read stands in for another release's scope.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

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

    Examples:
      | command                                      |
      | ls                                           |
      | info demo@fixtures                           |
      | install demo@fixtures --scope project        |
      | uninstall demo@fixtures --scope project      |
      | update                                       |
      | fetch demo@fixtures                          |
      | reinstall demo@fixtures                      |
      | enable demo@fixtures                         |
      | disable demo@fixtures                        |
      | prune                                        |
      | pending                                      |
      | apply                                        |
      | autoapply                                    |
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
      | kind         | usage-info                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | severity     | info                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
      | needs reload | false                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
      | usage        | Usage: /claude:plugin <bootstrap\|install\|uninstall\|prune\|update\|fetch\|reinstall\|list\|ls\|info\|pending\|apply\|reset\|autoapply\|enable\|disable\|import\|browse\|reload\|marketplace\|market\|help> ...\n  bootstrap                                          add anthropics/claude-plugins-official to user scope\n  install <plugin>@<marketplace> [--scope user\|project]\n  uninstall <plugin>@<marketplace> [--scope user\|project] [--keep-data] [--local] [--prune]\n  prune [--scope user\|project] [--dry-run]\n  update [<plugin>@<marketplace> \| @<marketplace>] [--scope user\|project]\n  fetch [<plugin>@<marketplace> \| @<marketplace>] [--scope user\|project]\n  reinstall [<plugin>@<marketplace> \| @<marketplace>] [--scope user\|project]\n  list [<marketplace>] [--scope user\|project]   (alias: ls)\n  info <plugin>@<marketplace> [--scope user\|project]\n  pending [--scope user\|project]\n  apply [--scope user\|project]\n  reset [--scope user\|project] [--keep-data]\n  autoapply [on\|off] [--scope user\|project] [--local]\n  enable <plugin>@<marketplace> [--scope user\|project] [--local]\n  disable <plugin>@<marketplace> [--scope user\|project] [--local]\n  import [--scope user\|project]\n  browse\n  reload                                             activate pending plugin changes in the current session\n  marketplace <add\|remove\|rm\|list\|ls\|info\|update\|autoupdate\|noautoupdate> ...   (alias: market)\n  help [marketplace] |
