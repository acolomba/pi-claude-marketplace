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
