Feature: Plugin rename preflight

  Apply checks a replacement before it removes the old plugin.
  Local folders, a git host and an npm registry stand in for publishers.

  Scenario: Applying a rename keeps the old plugin when it and its dependency would install the same skill
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | new  | 1.0.0   |
      | mid  | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"shared","version":"1.0.0","dependencies":["mid"]}
      """
    Given the published plugin "mid" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"shared","version":"1.0.0"}
      """
    Given the published plugin "new" of the marketplace "fixtures" has the skill "check" described as "Check." with this body:
      """
      Check.
      """
    Given the published plugin "mid" of the marketplace "fixtures" has the skill "check" described as "Check." with this body:
      """
      Check.
      """
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"},{"name":"mid","source":"./plugins/mid","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    Given a config in scope project and layer local, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    | true    |
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade      |
      | severity       | error                          |
      | needs reload   | false                          |
      | tally label    | Reconcile                      |
      | tally failures | 1                              |
      | tally warnings | 0                              |
      | summary        | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status | reasons           | scope   | cause chain                                                                                                                     | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | failed | dependency failed | project | the plugin "old" stays as it is, Cross-plugin name conflict:\n  - skill "shared-check" already claimed by plugin "new@fixtures" | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | old@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |

  Scenario: Applying two renames to the same skill keeps the second old plugin
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | last | 1.0.0   |
      | old  | 1.0.0   |
      | new  | 1.0.0   |
      | mid  | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the user has run "/claude:plugin install last@fixtures --scope project"
    Given the plugin "last@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"shared","version":"1.0.0"}
      """
    Given the published plugin "mid" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"shared","version":"1.0.0"}
      """
    Given the published plugin "new" of the marketplace "fixtures" has the skill "check" described as "Check." with this body:
      """
      Check.
      """
    Given the published plugin "mid" of the marketplace "fixtures" has the skill "check" described as "Check." with this body:
      """
      Check.
      """
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"},{"name":"mid","source":"./plugins/mid","version":"1.0.0"}],
        "renames": {"old":"new","last":"mid"}
      }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade      |
      | severity            | error                          |
      | needs reload        | true                           |
      | tally label         | Reconcile                      |
      | tally failures      | 1                              |
      | tally warnings      | 0                              |
      | summary             | A plugin operation has failed. |
      | tally success count | 2                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | mid@fixtures | mid  | failed      | unreadable         | project |         | the plugin "last" stays as it is               | false           |       |                  |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed   |                    | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | new@fixtures  |
      | last@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | last@fixtures | 1.0.0   | true    |
      | new@fixtures  | 1.0.0   | true    |
    Then the data directory of "last@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |

  @mcp
  Scenario: Applying a rename keeps the old plugin when a user server owns the replacement key
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | new  | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" declares the mcp server "search"
    Given the user has configured the hooks' stub mcp server "plugin_new_search_" in the mcp-adapter.json file of the project scope
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    Given a config in scope project and layer local, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    | true    |
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade      |
      | severity       | error                          |
      | needs reload   | false                          |
      | tally label    | Reconcile                      |
      | tally failures | 1                              |
      | tally warnings | 0                              |
      | summary        | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status | reasons    | scope   | cause chain                     | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | failed | unreadable | project | the plugin "old" stays as it is | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | old@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |

  Scenario: Applying a rename keeps the old plugin when a required dependency is missing
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | new  | 1.0.0   |
      | mid  | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"new","version":"1.0.0","dependencies":["mid"]}
      """
    Given the published plugin "mid" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"mid","version":"1.0.0","dependencies":["absent"]}
      """
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"},{"name":"mid","source":"./plugins/mid","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    Given a config in scope project and layer local, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    | true    |
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade      |
      | severity       | error                          |
      | needs reload   | false                          |
      | tally label    | Reconcile                      |
      | tally failures | 1                              |
      | tally warnings | 0                              |
      | summary        | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status | reasons           | scope   | cause chain                                                                                       | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | failed | dependency failed | project | the plugin "old" stays as it is, Dependency "absent@fixtures" is not declared by its marketplace. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | old@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 2                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id           | name | status         | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | will install   |         | project |         |                                                |                 |       |                  |
      | fixtures         | project           | old@fixtures | old  | will uninstall | renamed | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
    Then the session offers these skills:
      | command          | description           |
      | /skill:old-skill | A skill of old 1.0.0. |

  Scenario: Applying a rename checks the engines of the offered plugin before changing either key
    Given the marketplace "fixtures" is published as a url source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | new  | 2.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"new","version":"2.0.0","engines":{"claude-code":">=99.0.0"}}
      """
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"2.0.0"}],
        "renames": {"old":"new"}
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    Given a config in scope project and layer local, with these marketplaces:
      | name     | source                               | autoupdate |
      | fixtures | https://{git host}/acme/fixtures.git |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    | true    |
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade      |
      | severity       | error                          |
      | needs reload   | false                          |
      | tally label    | Reconcile                      |
      | tally failures | 1                              |
      | tally warnings | 0                              |
      | summary        | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status | reasons          | scope   | cause chain                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | failed | engines mismatch | project | the plugin "old" stays as it is, "new" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the git host receives no request
    Then the config and installation record bytes of the project scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | old@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 2                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id           | name | status         | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | will install   |         | project |         |                                                |                 |       |                  |
      | fixtures         | project           | old@fixtures | old  | will uninstall | renamed | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
    Then the session offers these skills:
      | command          | description           |
      | /skill:old-skill | A skill of old 1.0.0. |

  Scenario: Applying a rename checks the engines of a required dependency before uninstalling
    Given the marketplace "fixtures" is published as a url source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | new  | 1.0.0   |
      | mid  | 1.0.0   |
      | lib  | 2.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"new","version":"1.0.0","dependencies":["mid"]}
      """
    Given the published plugin "mid" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"mid","version":"1.0.0","dependencies":["lib"]}
      """
    Given the published plugin "lib" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"lib","version":"2.0.0","engines":{"claude-code":">=99.0.0"}}
      """
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"},{"name":"mid","source":"./plugins/mid","version":"1.0.0"},{"name":"lib","source":"./plugins/lib","version":"2.0.0"}],
        "renames": {"old":"new"}
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    Given a config in scope project and layer local, with these marketplaces:
      | name     | source                               | autoupdate |
      | fixtures | https://{git host}/acme/fixtures.git |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    | true    |
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade      |
      | severity       | error                          |
      | needs reload   | false                          |
      | tally label    | Reconcile                      |
      | tally failures | 1                              |
      | tally warnings | 0                              |
      | summary        | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status | reasons           | scope   | cause chain                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | failed | dependency failed | project | the plugin "old" stays as it is, "lib" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the git host receives these requests:
      | method | path                                                 | status |
      | GET    | /acme/fixtures.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/fixtures.git/git-upload-pack                   | 200    |
    Then the config and installation record bytes of the project scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | old@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 2                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id           | name | status         | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | will install   |         | project |         |                                                |                 |       |                  |
      | fixtures         | project           | old@fixtures | old  | will uninstall | renamed | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
    Then the session offers these skills:
      | command          | description           |
      | /skill:old-skill | A skill of old 1.0.0. |

  Scenario: Applying a rename reports a package warning after the new plugin installs
    Given the npm registry serves these packages:
      | name    | version |
      | pkd-dep | 1.0.0   |
    Given the marketplace "fixtures" is published as a url source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | new  | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" depends on these npm packages:
      | name    | version |
      | pkd-dep | 1.0.0   |
    Given the npm registry answers 404 for the package "pkd-dep"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count | header                                                   | lines                                             |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 2                   |                                                          |                                                   |
      | diagnostic                | warning  | false        |             |                |                |                     | 1 post-install warning surfaced from reconcile installs. | Plugin dependency install failed (npm): no output |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed   |                    | project | 1.0.0   |                                                |                 |       |                  |
    Then the npm registry receives these requests:
      | method | path                         | status |
      | GET    | /pkd-dep/-/pkd-dep-1.0.0.tgz | 404    |
    Then the plugin "new" installed in the project scope has no npm packages
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |

  Scenario: Applying again installs the renamed plugin after the user moves a file blocking its skill
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | new  | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" adds the skill "extra" over a file in the project scope
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0","defaultEnabled":false}],
        "renames": {"old":"new"}
      }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade      |
      | severity            | error                          |
      | needs reload        | true                           |
      | summary             | A plugin operation has failed. |
      | tally label         | Reconcile                      |
      | tally failures      | 1                              |
      | tally warnings      | 0                              |
      | tally success count | 1                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | failed      | source missing     | project |         |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds no plugins
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |
    When the user moves the file blocking the skill "extra" of the plugin "new" in the project scope aside
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status    | reasons | scope   | version |
      | fixtures         | project           | new@fixtures | new  | installed |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:new-extra | The extra skill.      |
      | /skill:new-skill | A skill of new 1.0.0. |

  Scenario: Applying again installs a disabled replacement after the user moves a file blocking its skill
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | old  | 1.0.0   |
      | new  | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the user has run "/claude:plugin disable old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the published plugin "new" of the marketplace "fixtures" adds the skill "extra" over a file in the project scope
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade      |
      | severity            | error                          |
      | needs reload        | true                           |
      | summary             | A plugin operation has failed. |
      | tally label         | Reconcile                      |
      | tally failures      | 1                              |
      | tally warnings      | 0                              |
      | tally success count | 1                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | failed      | source missing     | project |         |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | false   |
    Then the installation record of the project scope holds no plugins
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |
    When the user moves the file blocking the skill "extra" of the plugin "new" in the project scope aside
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status    | reasons | scope   | version |
      | fixtures         | project           | new@fixtures | new  | disabled  |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | false   |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |



  Scenario: Applying a rename fetches its pinned plugin once alongside an unrelated uninstall and a marketplace removal
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | old   | 1.0.0   |
      | new   | 1.0.0   |
      | spare | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the user has run "/claude:plugin install spare@fixtures --scope project"
    Given the marketplace "retired" is published as a dir source
    Given the marketplace "retired" offers these plugins:
      | name  | version |
      | other | 1.0.0   |
    Given the marketplace "retired" is added to the project scope
    Given the user has run "/claude:plugin install other@retired --scope project"
    Given a config in scope project and layer base, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    | true    |
    Given the git repository "renamed" holds these plugins:
      | name | version | path |
      | new  | 1.0.0   |      |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"spare","source":"./plugins/spare","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    Given the marketplace "fixtures" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | new  | url         | renamed    | true   |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 5                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial | marketplace status |
      | fixtures         | project           | old@fixtures   | old   | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |                    |
      | fixtures         | project           | spare@fixtures | spare | uninstalled |                    | project | 1.0.0   |                                                |                 |       |                  |                    |
      | fixtures         | project           | new@fixtures   | new   | installed   |                    | project | 1.0.0   |                                                |                 |       |                  |                    |
      | retired          | project           | other@retired  | other | uninstalled |                    | project |         |                                                |                 |       |                  | removed            |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/renamed.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/renamed.git/git-upload-pack                   | 200    |
      | POST   | /acme/renamed.git/git-upload-pack                   | 200    |
      | GET    | /acme/renamed.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/renamed.git/git-upload-pack                   | 200    |
      | POST   | /acme/renamed.git/git-upload-pack                   | 200    |
    Then the project scope holds these git clones:
      | clone  | origin                              | revision             |
      | plugin | https://{git host}/acme/renamed.git | {renamed revision 1} |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | true    |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:new-skill | A skill of new 1.0.0. |
