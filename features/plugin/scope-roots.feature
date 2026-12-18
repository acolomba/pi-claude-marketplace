Feature: Plugin scope roots

  The project scope and the user scope are this project's .pi folder and pi's agent folder. A symbolic
  link that makes them one folder, or that makes it unclear whether they are one folder, gets the same
  refusal, while the home folder and a relative agent folder keep them apart (ISO-02, ISO-06, D-SI-01).
  A temporary sandbox stands in for the home, agent, and project folders.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: An uninstall refuses while pi's agent folder is a symbolic link to this project's .pi folder, and changes nothing (ISO-02, ISO-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the refusal." to its data directory in the project scope
    Given pi runs with its agent folder at a symbolic link to this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged
    Then the command result contains no absolute sandbox path

  Scenario: An uninstall refuses while this project's .pi folder is a symbolic link to pi's agent folder, and changes nothing (ISO-02, ISO-03)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the refusal." to its data directory in the user scope
    Given this project's .pi folder is a symbolic link to pi's agent folder
    Given the files of the user scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the user scope are unchanged
    Then the command result contains no absolute sandbox path

  Scenario: Adding a marketplace refuses while pi's agent folder is this project's .pi folder through a linked parent folder before that folder exists (ISO-02, ISO-03)
    Given pi runs with its agent folder at this project's .pi folder through a linked parent folder
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/fixtures"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the project scope holds no marketplace record
    Then the user scope holds no marketplace record
    Then the command result contains no absolute sandbox path

  Scenario: Installing into the user scope refuses while this project's .pi folder is a symbolic link to a folder that does not exist (ISO-02, ISO-03)
    Given the marketplace "fixtures" is added to the user scope
    Given this project's .pi folder is a symbolic link to a folder that does not exist
    Given the files of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind                | severity | needs reload | relation  |
      | scope-roots-refused | error    | false        | uncertain |
    Then the files of the user scope are unchanged
    Then the command result contains no absolute sandbox path

  Scenario: An install refused while this project's .pi folder is a symbolic link to a folder that does not exist refuses the same way when the user runs it again (ISO-02)
    Given the marketplace "fixtures" is added to the user scope
    Given this project's .pi folder is a symbolic link to a folder that does not exist
    Given the files of the user scope are remembered
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which failed
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind                | severity | needs reload | relation  |
      | scope-roots-refused | error    | false        | uncertain |
    Then the files of the user scope are unchanged

  Scenario: Installing into the user scope runs while pi's agent folder is a relative path outside this project's .pi folder (D-SI-01)
    Given pi runs with its agent folder at a relative path inside this project, outside its .pi folder
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: In the home folder, uninstalling the project installation keeps the user installation of the same plugin (ISO-06)
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the project scope has no installed plugins
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: In the home folder, listing shows both installations of the same plugin and no warning (ISO-06)
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin list"
    Then the command reports these results:
      | kind    | severity | needs reload | tally failures | tally label | tally success count | tally warnings |
      | cascade | info     | false        | 0              | Plugin list | 2                   | 0              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | project | 1.0.0   |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user    | 1.0.0   |
