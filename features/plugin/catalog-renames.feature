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
    When the user runs "/claude:plugin update old@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status  | reasons         | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | skipped | not in manifest | project | 1.0.0   | Renamed to "new" in the "fixtures" marketplace | false           |       |                  |
    When the user runs "/claude:plugin reinstall old@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status  | reasons         | scope   | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | skipped | not in manifest | project | Renamed to "new" in the "fixtures" marketplace | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | old@fixtures | 1.0.0   | true    |

  Scenario: List and info say what the catalog says about a renamed and a dropped plugin
    Given the user has run "/claude:plugin install gone@fixtures --scope project"
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "new", "source": "./new", "version": "1.0.0" }],
        "renames": { "old": "new", "gone": null }
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    When the user runs "/claude:plugin list --installed --scope project"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | gone@fixtures | gone | installed | not in manifest | project | 1.0.0   | Removed from the "fixtures" marketplace        | false           |       |                  |
      | fixtures         | project           | old@fixtures  | old  | installed | not in manifest | project | 1.0.0   | Renamed to "new" in the "fixtures" marketplace | false           |       |                  |
    When the user runs "/claude:plugin info old@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                    |
      | marketplace details autoupdate | false                                          |
      | marketplace name               | fixtures                                       |
      | marketplace scope              | project                                        |
      | needs reload                   | false                                          |
      | plugin components resolved     | true                                           |
      | plugin components skills       | old-skill                                      |
      | plugin id                      | old@fixtures                                   |
      | plugin name                    | old                                            |
      | plugin notes                   | Renamed to "new" in the "fixtures" marketplace |
      | plugin reasons                 | not in manifest                                |
      | plugin scope                   | project                                        |
      | plugin status                  | installed                                      |
      | plugin version                 | 1.0.0                                          |
      | severity                       | info                                           |
    When the user runs "/claude:plugin info gone@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                             |
      | marketplace details autoupdate | false                                   |
      | marketplace name               | fixtures                                |
      | marketplace scope              | project                                 |
      | needs reload                   | false                                   |
      | plugin components resolved     | true                                    |
      | plugin components skills       | gone-skill                              |
      | plugin id                      | gone@fixtures                           |
      | plugin name                    | gone                                    |
      | plugin notes                   | Removed from the "fixtures" marketplace |
      | plugin reasons                 | not in manifest                         |
      | plugin scope                   | project                                 |
      | plugin status                  | installed                               |
      | plugin version                 | 1.0.0                                   |
      | severity                       | info                                    |

  Scenario: Loading says the new name of an installed dependency that no config file names
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
      | libs | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "dependencies": ["lib"] },
          { "name": "libs", "source": "./plugins/libs", "version": "1.0.0" }
        ],
        "renames": { "lib": "libs" }
      }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons         | scope   | cause chain                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | failed | not in manifest | project | Renamed to "libs" in the "tools" marketplace | false           |       |                  |

  Scenario: Applying a rename to null uninstalls the plugin and drops its key
    Given the user has run "/claude:plugin install gone@fixtures --scope project"
    Given the user has run "/claude:plugin install new@fixtures --scope project"
    Given the plugin "gone@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "new", "source": "./plugins/new", "version": "1.0.0" }],
        "renames": { "gone": null }
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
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
      | marketplace name | marketplace scope | id            | name | status      | reasons                             | scope   | version |
      | fixtures         | project           | gone@fixtures | gone | uninstalled | removed from marketplace, data kept | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |
    Then the data directory of "gone@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |

  Scenario: Applying drops the key of a removed plugin that is not installed
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | gone   | true    |
      | fixtures    | new    | false   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "new", "source": "./plugins/new", "version": "1.0.0" }],
        "renames": { "gone": null }
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind                | cascade           |
      | severity            | info              |
      | needs reload        | false             |
      | needs apply         | true              |
      | tally label         | Reconcile pending |
      | tally failures      | 0                 |
      | tally warnings      | 0                 |
      | tally success count | 1                 |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                  | scope   |
      | fixtures         | project           | gone@fixtures | gone | skipped | removed from marketplace | project |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | false                     |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                  | scope   |
      | fixtures         | project           | gone@fixtures | gone | skipped | removed from marketplace | project |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | false   |
    Then the installation record of the project scope holds no plugins

  Scenario: Loading and pending list a removal and change nothing
    Given the user has run "/claude:plugin install gone@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "new", "source": "./plugins/new", "version": "1.0.0" }],
        "renames": { "gone": null }
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind                | cascade           |
      | severity            | info              |
      | needs reload        | false             |
      | needs apply         | true              |
      | tally label         | Reconcile pending |
      | tally failures      | 0                 |
      | tally warnings      | 0                 |
      | tally success count | 1                 |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status         | reasons                  | scope   | version |
      | fixtures         | project           | gone@fixtures | gone | will uninstall | removed from marketplace | project | 1.0.0   |
    Then the config and installation record bytes of the project scope are unchanged
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status         | reasons                  | scope   | version |
      | fixtures         | project           | gone@fixtures | gone | will uninstall | removed from marketplace | project | 1.0.0   |
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Applying removes a plugin that a marketplace with forceRemoveDeletedPlugins dropped, and keeps its data folder
    Given the user has run "/claude:plugin install gone@fixtures --scope project"
    Given the plugin "gone@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "new", "source": "./plugins/new", "version": "1.0.0" }],
        "forceRemoveDeletedPlugins": true
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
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
      | marketplace name | marketplace scope | id            | name | status      | reasons                             | scope   | version | cause chain                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | gone@fixtures | gone | uninstalled | removed from marketplace, data kept | project | 1.0.0   | the marketplace "fixtures" sets "forceRemoveDeletedPlugins" and no longer lists the plugin | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins
    Then the data directory of "gone@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |

  Scenario: A plugin whose catalog entry cannot be read is not removed
    Given the user has run "/claude:plugin install gone@fixtures --scope project"
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "new", "source": "./plugins/new", "version": "1.0.0" },
          { "name": "old", "source": 7 },
          { "source": "./plugins/gone" }
        ],
        "forceRemoveDeletedPlugins": true
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade           |
      | severity       | warning                             |
      | needs reload   | false                               |
      | summary        | A plugin operation needs attention. |
      | tally label    | Reconcile                           |
      | tally failures | 0                                   |
      | tally warnings | 1                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                       | cause truncated | leaks | rollback partial |
      | fixtures         | project           | gone@fixtures | gone | failed | not in manifest | project | Plugin "gone" not found in marketplace "fixtures" | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Applying moves a renamed plugin to its new name and keeps the old data folder
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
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
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed   |                    | project | 1.0.0   |                                                |                 |       |                  |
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
      | /skill:new-skill | A skill of new 1.0.0. |

  Scenario: Retrying a rename through an alias keeps the old data and installs the enabled plugin
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                       | autoupdate |
      | alias | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | alias       | new    | true    |
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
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
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed   |                    | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | new@alias | true    |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |

  Scenario: Retrying a rename through an alias keeps the old data and installs the disabled plugin
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                       | autoupdate |
      | alias | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | alias       | new    | false   |
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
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
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | disabled    |                    | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | new@alias | false   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | false   |
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |

  Scenario: Loading and pending list the move and change nothing
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind                | cascade           |
      | severity            | info              |
      | needs reload        | false             |
      | needs apply         | true              |
      | tally label         | Reconcile pending |
      | tally failures      | 0                 |
      | tally warnings      | 0                 |
      | tally success count | 2                 |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status         | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | will install   |         | project |         |                                                |                 |       |                  |
      | fixtures         | project           | old@fixtures | old  | will uninstall | renamed | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 2                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id           | name | status         | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | will install   |         | project |         |                                                |                 |       |                  |
      | fixtures         | project           | old@fixtures | old  | will uninstall | renamed | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Applying a rename that cannot install the new plugin keeps the old one
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/absent","version":"1.0.0"}],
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
      | marketplace name | marketplace scope | id           | name | status | reasons        | scope   | cause chain                     | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | failed | source missing | project | the plugin "old" stays as it is | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | old@fixtures | 1.0.0   | true    |

  Scenario: Applying moves a renamed plugin whose plugin.json keeps the old name
    Given the published plugin "old" of the marketplace "fixtures" has the agent "reviewer"
    Given the published plugin "old" of the marketplace "fixtures" has the slash command "deploy" described as "Deploy" with this body:
      """
      Deploy.
      """
    Given the published plugin "old" of the marketplace "fixtures" has the workflow "ship" described as "Ship" that returns "done"
    Given the user has run "/claude:plugin install old@fixtures --scope project", which warned
    Given the published plugin "new" of the marketplace "fixtures" has the agent "reviewer"
    Given the published plugin "new" of the marketplace "fixtures" has the slash command "deploy" described as "Deploy" with this body:
      """
      Deploy.
      """
    Given the published plugin "new" of the marketplace "fixtures" has the workflow "ship" described as "Ship" that returns "done"
    Given the published plugin "new" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"old","version":"1.0.0"}
      """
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
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons                                              | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept                                   | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed   | requires pi-subagents, requires pi-dynamic-workflows | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command              | description           |
      | /skill:old-new-skill | A skill of new 1.0.0. |



  Scenario: Applying follows a chain of renames
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"between","between":"new"}
      }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed   |                    | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |

  Scenario Outline: Applying a rename whose chain does not end at a listed plugin changes nothing
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": <map>
      }
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade           |
      | severity       | warning                             |
      | needs reload   | false                               |
      | summary        | A plugin operation needs attention. |
      | tally label    | Reconcile                           |
      | tally failures | 0                                   |
      | tally warnings | 1                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status | reasons         | scope   | cause chain                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | failed | not in manifest | project | Plugin "old" not found in marketplace "fixtures" | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged

    Examples:
      | map                         |
      | {"old":"gone","gone":"old"} |
      | {"old":"gone"}              |
      | {"old":7}                   |
      | ["old","new"]               |

  Scenario: Applying a rename replaces the key in both config files of a project
    Given the user has run "/claude:plugin install old@fixtures --scope project"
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
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed   |                    | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | true    |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |

  Scenario: Applying a shared rename keeps the first declaration in each file
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    | true    |
      | fixtures    | gone   | false   |
    Given a config in scope project and layer local, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | gone   | false   |
      | fixtures    | old    | true    |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new","gone":"new"}
      }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | gone@fixtures | gone | skipped     | renamed            | project |         | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | old@fixtures  | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures  | new  | disabled    |                    | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | true    |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | false   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | false   |

  Scenario: Applying a rename whose new name the config holds already drops the old key only
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the user has run "/claude:plugin install new@fixtures --scope project"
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
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |

  Scenario: Applying a config with an old name in a project with no installed plugin
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    | true    |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind                | cascade           |
      | severity            | info              |
      | needs reload        | false             |
      | needs apply         | true              |
      | tally label         | Reconcile pending |
      | tally failures      | 0                 |
      | tally warnings      | 0                 |
      | tally success count | 2                 |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status       | reasons | scope   | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | will install |         | project |                                                |                 |       |                  |
      | fixtures         | project           | old@fixtures | old  | skipped      | renamed | project | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status    | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | skipped   | renamed | project |         | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed |         | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | true    |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |

  Scenario: Applying a rename to a plugin from a git repository clones it once
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the git repository "renamed" holds these plugins:
      | name | version | path |
      | new  | 1.0.0   |      |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [],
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
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | installed   |                    | project | 1.0.0   |                                                |                 |       |                  |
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
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:new-skill | A skill of new 1.0.0. |

  Scenario: Applying a rename of a disabled plugin installs the new one disabled
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the user has run "/claude:plugin disable old@fixtures --scope project"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind                | cascade           |
      | severity            | info              |
      | needs reload        | false             |
      | needs apply         | true              |
      | tally label         | Reconcile pending |
      | tally failures      | 0                 |
      | tally warnings      | 0                 |
      | tally success count | 2                 |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status         | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | new@fixtures | new  | will install   |         | project |         |                                                |                 |       |                  |
      | fixtures         | project           | old@fixtures | old  | will uninstall | renamed | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | new@fixtures | new  | disabled    |                    | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | false   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | false   |

  Scenario: Applying keeps a renamed plugin that an enabled plugin needs, and names that plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
      | libs | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          {"name":"app","source":"./plugins/app","version":"1.0.0","dependencies":["lib"]},
          {"name":"libs","source":"./plugins/libs","version":"1.0.0"}
        ],
        "renames": {"lib":"libs"}
      }
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade           |
      | severity            | warning                             |
      | needs reload        | false                               |
      | summary             | A plugin operation needs attention. |
      | tally label         | Reconcile                           |
      | tally failures      | 0                                   |
      | tally warnings      | 1                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons         | scope   | cause chain                                                                                | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | failed | not in manifest | project | Renamed to "libs" in the "tools" marketplace. "app@tools" still needs "lib", so it stays | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Applying a config with an old name in a project that has no marketplace yet
    Given the user has run "/claude:plugin marketplace remove fixtures --scope project"
    Given a config in scope project and layer base, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    |         |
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
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id           | name | status    | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | added              | old@fixtures | old  | skipped   | renamed | project |         | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | added              | new@fixtures | new  | installed |         | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |

  Scenario: Resetting stops before disabled installs when a local rename fails
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    |         |
      | fixtures    | gone   | false   |
    Given a config in scope project and layer local, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | old    |         |
    Given the local config links to a file outside the project scope before the reset
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new"},{"name":"gone","source":"./plugins/gone"}],
        "renames": {"old":"new"}
      }
      """
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade    |
      | severity            | error                        |
      | needs reload        | false                        |
      | summary             | Some operations have failed. |
      | tally label         | Reset                        |
      | tally failures      | 2                            |
      | tally warnings      | 0                            |
      | tally success count | 1                            |
    Then the results list these marketplaces and plugins:
      | marketplace name          | marketplace scope | marketplace status | marketplace reasons | id                                                  | name                      | status | reasons    | scope   | cause chain                                                                                                             | cause truncated | leaks | rollback partial |
      | claude-plugins.local.json | project           | failed             | unreadable          | claude-plugins.local.json@claude-plugins.local.json | claude-plugins.local.json | failed | unreadable | project | saveConfig contains symlink claude-plugins.local.json -> outside.json (parent: .pi, target: claude-plugins.local.json). | false           |       |                  |
      | fixtures                  | project           | added              |                     |                                                     |                           |        |            |         |                                                                                                                         |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            | enabled |
      | new@fixtures  |         |
      | gone@fixtures | false   |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id           |
      | old@fixtures |
    Then the installation record of the project scope holds no plugins
    When the user moves the local config back into the project scope after the failed reset
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 4                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | added              | old@fixtures  | old  | skipped   | renamed | project |         | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | added              | new@fixtures  | new  | installed |         | project | 1.0.0   |                                                |                 |       |                  |
      | fixtures         | project           | added              | gone@fixtures | gone | disabled  |         | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            | enabled |
      | new@fixtures  |         |
      | gone@fixtures | false   |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | gone@fixtures | 1.0.0   | false   |
      | new@fixtures  | 1.0.0   | true    |

  Scenario: Resetting installs a renamed plugin under its new name
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the shared data of the project scope holds the file "session.env" with the text "shared" before the reset
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id           | name | status      | reasons | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | added              | old@fixtures | old  | uninstalled | renamed | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | added              | new@fixtures | new  | installed   |         | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | new@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | true    |
    Then the reset has kept the file "session.env" with the text "shared" in the shared data of the project scope
    Then the project has no file ".pi/pi-claude-marketplace/data/fixtures/old/notes.txt"
    Then the project has no file ".pi/pi-claude-marketplace/data/fixtures/new/notes.txt"

  Scenario: Resetting installs a renamed plugin that is disabled under its new name and keeps it disabled
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the user has run "/claude:plugin disable old@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the shared data of the project scope holds the file "session.env" with the text "shared" before the reset
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":"new"}
      }
      """
    When the user runs "/claude:plugin reset --scope project --keep-data"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id           | name | status      | reasons            | scope   | version | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | added              | old@fixtures | old  | uninstalled | renamed, data kept | project | 1.0.0   | renamed to "new" in the marketplace "fixtures" | false           |       |                  |
      | fixtures         | project           | added              | new@fixtures | new  | disabled    | data kept          | project | 1.0.0   |                                                |                 |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | new@fixtures | false   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | new@fixtures | 1.0.0   | false   |
    Then the reset has kept the file "session.env" with the text "shared" in the shared data of the project scope
    Then the data directory of "old@fixtures" in the project scope holds these files:
      | file      | text |
      | notes.txt | kept |
    Then the project has no file ".pi/pi-claude-marketplace/data/fixtures/new/notes.txt"

  Scenario: Resetting drops the keys of plugins that the catalog removed or dropped by force
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the user has run "/claude:plugin install gone@fixtures --scope project"
    Given the plugin "old@fixtures" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    Given the shared data of the project scope holds the file "session.env" with the text "shared" before the reset
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{"name":"new","source":"./plugins/new","version":"1.0.0"}],
        "renames": {"old":null},
        "forceRemoveDeletedPlugins": true
      }
      """
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons                  | scope   | version | cause chain                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | added              | old@fixtures  | old  | uninstalled | removed from marketplace | project | 1.0.0   |                                                                                            |                 |       |                  |
      | fixtures         | project           | added              | gone@fixtures | gone | uninstalled | removed from marketplace | project | 1.0.0   | the marketplace "fixtures" sets "forceRemoveDeletedPlugins" and no longer lists the plugin | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the reset has kept the file "session.env" with the text "shared" in the shared data of the project scope
    Then the project has no file ".pi/pi-claude-marketplace/data/fixtures/old/notes.txt"
    Then the project has no file ".pi/pi-claude-marketplace/data/fixtures/new/notes.txt"
