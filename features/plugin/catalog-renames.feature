Feature: Plugin catalog renames

  A marketplace says with "renames" that a plugin has a new name or is gone.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | gone | 1.0.0   |
      | new  | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope

  Scenario: Installing or updating a plugin under its old name names the new one
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "new", "source": "./new", "version": "1.0.0" }],
        "renames": { "old": "new", "gone": "new" }
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    When the user runs "/claude:plugin install gone@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                                                  | cause truncated | leaks | rollback partial |
      | fixtures         | project           | gone@fixtures | gone | failed | not in manifest | project | Plugin "gone" not found in marketplace "fixtures". It is now "new@fixtures". | false           |       |                  |
