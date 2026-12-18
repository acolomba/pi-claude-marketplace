Feature: Plugin shared scope roots

  When this project's .pi folder is also the Pi agent folder, the user scope and the project scope
  share one store, so a command that changes one scope changes the other. Every such command refuses,
  names the way out, and changes nothing (ISO-03, D-SI-01). A Pi started with its agent folder at
  this project's .pi folder stands in for a user who set PI_CODING_AGENT_DIR that way.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: Uninstalling from the project scope refuses while this project's .pi folder is the Pi agent folder and changes nothing (ISO-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged
    Then the command result contains no absolute sandbox path
