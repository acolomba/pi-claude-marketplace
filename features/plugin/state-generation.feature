Feature: Plugin state generation

  A load that finds a scope of another generation warns once, names the reset, and leaves that scope as it was.
  A record rewritten with a schema version this release does not read stands in for another release's scope,
  and a local marketplace for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: A load warns once for a project scope of another generation and changes none of its files (GEN-02)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-skipped | warning  | false        | project | {newer schema version} |
    Then the files of the project scope are unchanged
