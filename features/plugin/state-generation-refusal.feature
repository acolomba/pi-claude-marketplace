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
      | kind                     | severity | needs reload | scope   | found |
      | state-generation-refused | error    | false        | project | 4     |
    Then the files of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged
