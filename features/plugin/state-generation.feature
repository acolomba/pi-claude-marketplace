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

  Scenario: With autoapply on, a load warns once for a project scope of another generation and applies nothing there (GEN-02, AAP-02)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope project and layer base, with this text:
      """
      { "autoapply": true }
      """
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-skipped | warning  | false        | project | {newer schema version} |
    Then the files of the project scope are unchanged

  Scenario: A load offers the skills a project scope of another generation already staged
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    When the user reloads pi
    Then the session reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-skipped | warning  | false        | project | {newer schema version} |
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: A load warns for a user scope of another generation and still loads the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the user scope is rewritten with a schema version this release does not read
    Given the config and installation record bytes of the user scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                     | severity | needs reload | scope | found                  |
      | state-generation-skipped | warning  | false        | user  | {newer schema version} |
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: A load warns for both scopes of another generation, project first
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the installation record of the user scope is rewritten with a schema version this release does not read
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    When the user reloads pi
    Then the session reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-skipped | warning  | false        | project | {newer schema version} |
      | state-generation-skipped | warning  | false        | user    | {newer schema version} |

  Scenario Outline: A load warns once for a project scope that release <release> left and changes none of its files (GEN-02)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "<release>" wrote it
    Given the files of the project scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                     | severity | needs reload | scope   | found   |
      | state-generation-skipped | warning  | false        | project | <found> |
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |
    Then the files of the project scope are unchanged

    Examples:
      | release | found |
      | 0.6.0   | 1     |
      | 0.19.2  | 2     |
      | 0.23.0  | 3     |

  Scenario: A load warns once for a project scope that release 0.4.3 left without a config and changes none of its files (GEN-02)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the project scope holds what release 0.4.3 left: its installation record and no config
    Given the files of the project scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                     | severity | needs reload | scope   | found |
      | state-generation-skipped | warning  | false        | project | 1     |
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |
    Then the files of the project scope are unchanged
