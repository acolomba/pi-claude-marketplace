Feature: Plugin linked cache

  A cloned repository can bring a project whose cache folder is a link to
  another folder. No command changes a file behind that link (SCACHE-06,
  NFR-10). A local marketplace stands in for a published one.

  Scenario: Removing a marketplace leaves the files behind a linked cache folder alone
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" is added to the project scope
    Given the cache folder of the project scope is a symbolic link to the folder "elsewhere" beside the extension folder, which holds these files:
      | file                   | text                         |
      | marketplace-names.json | Not the extension's names.   |
      | plugins/fixtures.json  | Not the extension's plugins. |
    When the user runs "/claude:plugin marketplace remove fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name     | scope   | status  |
      | fixtures | project | removed |
    Then the folder "elsewhere" beside the extension folder of the project scope holds these files:
      | file                   | text                         |
      | marketplace-names.json | Not the extension's names.   |
      | plugins/fixtures.json  | Not the extension's plugins. |

  Scenario: Apply installs a plugin with no warning and leaves the files behind a linked cache folder alone
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the cache folder of the project scope is a symbolic link to the folder "elsewhere" beside the extension folder, which holds these files:
      | file                  | text                         |
      | plugins/fixtures.json | Not the extension's plugins. |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the folder "elsewhere" beside the extension folder of the project scope holds these files:
      | file                  | text                         |
      | plugins/fixtures.json | Not the extension's plugins. |

  Scenario: Install completion offers plugins and writes nothing behind a linked cache folder
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the cache folder of the project scope is a symbolic link to the folder "elsewhere" beside the extension folder, which holds these files:
      | file      | text                       |
      | notes.txt | Not the extension's notes. |
    When the user requests plugin completions for "install --scope project "
    Then the plugin completion set for "install --scope project " contains these suggestions:
      | label         | value                                    | description |
      | demo@fixtures | "install --scope project demo@fixtures " |             |
    Then the folder "elsewhere" beside the extension folder of the project scope holds these files:
      | file      | text                       |
      | notes.txt | Not the extension's notes. |
