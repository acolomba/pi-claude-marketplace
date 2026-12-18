Feature: Plugin shared scope roots load

  While this project's .pi folder is the Pi agent folder, the user scope and the project scope share
  one store. A load reads that store once, as the user scope, warns once, and changes nothing, in a
  project Pi trusts or not (ISO-04, D-SI-01). A local marketplace stands in for a published one, and
  a Pi started with its agent folder at this project's .pi folder stands in for a user who set
  PI_CODING_AGENT_DIR that way.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: A reload of a shared store warns once and applies nothing, even with autoapply on (ISO-04)
    Given a config in scope project and layer base, with this text:
      """
      { "autoapply": true }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | needs apply | relation | tally label       | tally failures | tally warnings | tally success count |
      | scope-roots-shared | warning  | false        |             | shared   |                   |                |                |                     |
      | cascade            | info     | false        | true        |          | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status       | reasons | scope |
      | fixtures         | user              | demo@fixtures | demo | will install |         | user  |
    Then the files of the project scope are unchanged
    Then the user scope has no installed plugins
    Then the session offers no skills
