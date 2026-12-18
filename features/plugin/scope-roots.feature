Feature: Plugin scope roots

  The project scope and the user scope are this project's .pi folder and pi's agent folder. A symbolic
  link that makes them one folder, or that makes it unclear whether they are one folder, gets the same
  refusal, and the home folder keeps them apart (ISO-02, ISO-06). A temporary sandbox stands in for the
  home, agent, and project folders.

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
