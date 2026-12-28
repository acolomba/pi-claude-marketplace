Feature: Plugin list

  The list shows the plugins every added marketplace offers, with each one's status
  and install scope, and its filters keep only the rows they select. The scenarios run
  the real extension in a headless Pi, with local marketplaces and a loopback git host.

  Scenario: Completion uses the installed git version
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install ghp@tools --scope project"
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          {
            "name": "ghp",
            "source": { "source": "github", "repo": "acme/ghp" },
            "version": "2.0.0"
          }
        ]
      }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install alpha@extras --scope project"
    Given the marketplace "extras" offers these plugins:
      | name  | version |
      | alpha | 2.0.0   |
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name  | status     | reasons | scope   | version |
      | extras           | project           | alpha@extras | alpha | upgradable |         | project | 1.0.0   |
      | tools            | project           | ghp@tools    | ghp   | installed  |         | project | 1.0.0   |
    When the user requests plugin completions for "update --partial --scope project "
    Then the plugin completion set for "update --partial --scope project " contains these suggestions:
      | label        | value                                           | description |
      | alpha@extras | "update --partial --scope project alpha@extras " |             |

  Scenario: The list shows each kind of plugin with its status and scope
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 1.0.0   |
      | delta | 1.0.0   |
      | eps   | 1.0.0   |
      | gamma | 1.0.0   |
    Given the published plugin "delta" of the marketplace "tools" has an output style
    Given the published plugin "gamma" of the marketplace "tools" has an output style
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kilo | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install alpha@tools --scope project"
    Given the user has run "/claude:plugin install delta@tools --scope project --partial"
    Given the user has run "/claude:plugin install eps@tools --scope project"
    Given the user has run "/claude:plugin disable eps@tools --scope project"
    Given the user has run "/claude:plugin install kilo@extras --scope user"
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 2.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "alpha", "source": "./plugins/alpha", "version": "2.0.0" },
          { "name": "beta", "source": "./plugins/beta", "version": "1.0.0" },
          { "name": "delta", "source": "./plugins/delta", "version": "1.0.0" },
          { "name": "eps", "source": "./plugins/eps", "version": "1.0.0" },
          { "name": "gamma", "source": "./plugins/gamma", "version": "1.0.0" },
          { "name": "npmp", "source": { "source": "npm", "package": "npmp" }, "version": "1.0.0" }
        ]
      }
      """
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 8           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status              | reasons               | scope   | version |
      | extras           | user              | kilo@extras | kilo  | installed           |                       | user    | 1.0.0   |
      | tools            | project           | alpha@tools | alpha | upgradable          |                       | project | 1.0.0   |
      | tools            | project           | beta@tools  | beta  | available           |                       |         | 1.0.0   |
      | tools            | project           | delta@tools | delta | partially-installed | unsupported component | project | 1.0.0   |
      | tools            | project           | eps@tools   | eps   | disabled            |                       | project | 1.0.0   |
      | tools            | project           | gamma@tools | gamma | partially-available | unsupported component |         | 1.0.0   |
      | tools            | project           | ghp@tools   | ghp   | remote              |                       |         |         |
      | tools            | project           | npmp@tools  | npmp  | unavailable         | unsupported source    |         | 1.0.0   |
    Then the git host receives no request


  Scenario: Naming a marketplace no scope holds fails as not added
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list extras"
    Then the result has these fields:
      | kind         | marketplace-not-added               |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | A marketplace operation has failed. |
      | name         | extras                              |
      | reasons      | marketplace not added               |

  Scenario: Naming a marketplace no scope holds with a scope fails as not added to that scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list extras --scope project"
    Then the result has these fields:
      | kind         | marketplace-not-added               |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | A marketplace operation has failed. |
      | name         | extras                              |
      | scope        | project                             |
      | reasons      | marketplace not added               |

  Scenario: Naming a marketplace with a scope that does not hold it fails as not added to that scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list tools --scope user"
    Then the result has these fields:
      | kind         | marketplace-not-added               |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | A marketplace operation has failed. |
      | name         | tools                               |
      | scope        | user                                |
      | reasons      | marketplace not added to user scope |

  Scenario: The project scope filter lists a user marketplace from the project scope when a project installation added it
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kilo | 1.0.0   |
      | lima | 1.0.0   |
      | mike | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install kilo@extras --scope project"
    Given the user has run "/claude:plugin install lima@extras --scope user"
    When the user runs "/claude:plugin list --scope project"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 3           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status    | reasons | scope   | version |
      | extras           | project           | kilo@extras | kilo | installed |         | project | 1.0.0   |
      | extras           | project           | lima@extras | lima | available |         |         | 1.0.0   |
      | extras           | project           | mike@extras | mike | available |         |         | 1.0.0   |

  Scenario: The user scope filter offers a plugin installed only in the project scope as available
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kilo | 1.0.0   |
      | lima | 1.0.0   |
      | mike | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install kilo@extras --scope project"
    Given the user has run "/claude:plugin install lima@extras --scope user"
    When the user runs "/claude:plugin list --scope user"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 3           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status    | reasons | scope | version |
      | extras           | user              | kilo@extras | kilo | available |         |       | 1.0.0   |
      | extras           | user              | lima@extras | lima | installed |         | user  | 1.0.0   |
      | extras           | user              | mike@extras | mike | available |         |       | 1.0.0   |

  Scenario: The unfiltered list shows a plugin the project installed from a user marketplace under that marketplace (CMC-21, D-13-17)
    Given the marketplace "official" is published as a dir source
    Given the marketplace "official" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 1.0.0   |
    Given the marketplace "official" is added to the user scope
    Given the user has run "/claude:plugin install alpha@official --scope project"
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status    | reasons | scope   | version |
      | official         | user              | alpha@official | alpha | installed |         | project | 1.0.0   |
      | official         | user              | beta@official  | beta  | available |         |         | 1.0.0   |

  Scenario: The unfiltered list keeps a plugin the project installed from a user marketplace under that marketplace beside a project marketplace that offers a plugin of the same name (CMC-21, D-13-17)
    Given the marketplace "official" is published as a dir source
    Given the marketplace "official" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "team" is published as a dir source
    Given the marketplace "team" offers these plugins:
      | name  | version |
      | alpha | 0.9.0   |
    Given the marketplace "official" is added to the user scope
    Given the user has run "/claude:plugin install alpha@official --scope project"
    Given the marketplace "team" is added to the project scope
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status    | reasons | scope   | version |
      | official         | user              | alpha@official | alpha | installed |         | project | 1.0.0   |
      | team             | project           | alpha@team     | alpha | available |         |         | 0.9.0   |

  Scenario: The unfiltered list shows a plugin installed from a project marketplace that shares a user marketplace's name but not its source under the project header, and offers the user marketplace's copy as available (CMC-21, D-13-17)
    Given the marketplace "official" is published as a dir source
    Given the marketplace "official" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "team" is published as a dir source
    Given the marketplace "team" offers these plugins:
      | name  | version |
      | alpha | 0.9.0   |
    Given the marketplace "team" publishes this manifest:
      """
      {"name":"official","owner":{"name":"features"},"plugins":[{"name":"alpha","source":"./plugins/alpha","version":"0.9.0"}]}
      """
    Given the marketplace "official" is added to the user scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/team --scope project"
    Given the user has run "/claude:plugin install alpha@official --scope project"
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status    | reasons | scope   | version |
      | official         | project           | alpha@official | alpha | installed |         | project | 0.9.0   |
      | official         | user              | alpha@official | alpha | available |         |         | 1.0.0   |

  Scenario: The list shows the version a path-source plugin's plugin.json declares over its entry's
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 2.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [{ "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0" }]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | version |
      | tools            | project           | alpha@tools | alpha | available |         | 2.0.0   |

  Scenario: The list shows an installed path-source plugin whose plugin.json version matches the record as installed, not upgradable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 2.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [{ "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0" }]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install alpha@tools --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | tools            | project           | alpha@tools | alpha | installed |         | project | 2.0.0   |

  Scenario: The list names a path-source plugin whose directory is missing unavailable as source missing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [{ "name": "ghost", "source": "./plugins/ghost", "version": "1.0.0" }]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status      | reasons        | version |
      | tools            | project           | ghost@tools | ghost | unavailable | source missing | 1.0.0   |

  Scenario: The list names a plugin whose only component is an LSP server unavailable as lsp (D-NSC-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "clang", "source": "./plugins/clang", "version": "1.0.0" }]
      }
      """
    Given the marketplace "fixtures" has the file "plugins/clang/.lsp.json" at its root with this text:
      """
      { "clangd": { "command": "clangd", "extensionToLanguage": { ".c": "c" } } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status      | reasons | version |
      | fixtures         | project           | clang@fixtures | clang | unavailable | lsp     | 1.0.0   |

  Scenario: The list names a plugin whose only component is a hooks module unavailable as an unsupported component (D-NSC-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "styler", "source": "./plugins/styler", "version": "1.0.0" }]
      }
      """
    Given the marketplace "fixtures" has the file "plugins/styler/hooks/hooks.json" at its root with this text:
      """
      { "modules": ["./register.ts"] }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin list"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id              | name   | status      | reasons               | version |
      | fixtures         | project           | styler@fixtures | styler | unavailable | unsupported component | 1.0.0   |

  Scenario Outline: An entry with a wrong field is unavailable as an invalid manifest, and the other plugins still install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | review-bot  | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "code-review", "source": "./plugins/code-review", "version": "1.0.0" },
          { "name": "review-bot", "source": "./plugins/review-bot", "version": "1.0.0", <wrong field> }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id                | name        | status      | reasons          | version |
      | tools            | project           | code-review@tools | code-review | available   |                  | 1.0.0   |
      | tools            | project           | review-bot@tools  | review-bot  | unavailable | invalid manifest |         |
    When the user runs "/claude:plugin info review-bot@tools --scope project" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [project] <no autoupdate>
        ⊘ review-bot (unavailable) {invalid manifest}
          components: not resolved
          note: malformed marketplace entry: <fault>
      """
    When the user runs "/claude:plugin install review-bot@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id               | name       | status      | reasons          | cause chain                          | cause truncated | leaks | rollback partial |
      | tools            | project           | review-bot@tools | review-bot | unavailable | invalid manifest | malformed marketplace entry: <fault> | false           |       |                  |
    When the user runs "/claude:plugin install code-review@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id                | name        | status    | reasons | scope   | version |
      | tools            | project           | code-review@tools | code-review | installed |         | project | 1.0.0   |

    Examples:
      | wrong field                          | fault                                                         |
      | "strict": "yes"                      | strict: must be boolean                                       |
      | "defaultEnabled": null               | defaultEnabled: must be boolean                               |
      | "description": 5                     | description: must be string                                   |
      | "author": "Ada"                      | author: must be an object with a name                         |
      | "homepage": "example.com"            | homepage: must be a URL                                       |
      | "tags": "review"                     | tags: must be an array of strings                             |
      | "settings": "dark"                   | settings: must be object                                      |
      | "skills": 5                          | skills: Invalid input                                         |
      | "skills": ["../b"]                   | skills: must start with "./"                                  |
      | "agents": "./agents"                 | agents: must end with ".md"                                   |
      | "hooks": "./hooks/extra.txt"         | hooks: must end with ".json"                                  |
      | "hooks": { "NoSuchEvent": [] }       | hooks: unknown event name                                     |
      | "hooks": { "hooks": { "Stop": [] } } | hooks: must map event names to lists, with no "hooks" wrapper |

  Scenario: A path in plugin.json that does not start with ./ makes the plugin unavailable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "commands": "extra/hello.md" }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status      | reasons          | version |
      | tools            | project           | demo@tools | demo | unavailable | invalid manifest | 1.0.0   |
    When the user runs "/claude:plugin install demo@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status      | reasons          | cause chain                                           | cause truncated | leaks | rollback partial |
      | tools            | project           | demo@tools | demo | unavailable | invalid manifest | malformed plugin.json: commands: must start with "./" | false           |       |                  |

  Scenario: A plugin with a refused plugin.json name is listed as unavailable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "alpha tools", "version": "1.0.0" }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status      | reasons          | version |
      | tools            | project           | alpha@tools | alpha | unavailable | invalid manifest | 1.0.0   |
      | tools            | project           | beta@tools  | beta  | available   |                  | 1.0.0   |

  Scenario: The list shows the plugin.json version of a fetched git-source plugin whose entry declares none
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | version |
      | gits             | project           | ghp@gits | ghp  | available |         | 1.0.0   |
    Then the git host receives no request

  Scenario: The list shows a dependency recorded at its release tag's commit as upgradable when the catalog offers that version without the commit
    Given the git repository "lib" holds these plugins:
      | name | version | path |
      | lib  | 2.0.0   |      |
    Given the git repository "lib" has a revision only the tag "lib--v2.0.0" reaches, holding these plugins:
      | name  | version | path  |
      | lib   | 2.0.0   |       |
      | other | 1.0.0   | other |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^2.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | lib  | url         | lib        | false  |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin fetch lib@tools --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status     | reasons | scope   | version                |
      | tools            | project           | app@tools | app  | installed  |         | project | 1.0.0                  |
      | tools            | project           | lib@tools | lib  | upgradable |         | project | 2.0.0-{lib revision 2} |

  Scenario: The list shows an installed plugin as partially upgradable when its new version adds an unsupported component
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.1.0   |
    Given the published plugin "app" of the marketplace "tools" has an output style
    When the user runs "/claude:plugin list --scope project"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status               | reasons               | scope   | version |
      | tools            | project           | app@tools | app  | partially-upgradable | unsupported component | project | 1.0.0   |

  Scenario: The ls alias lists an installed plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install alpha@tools --scope project"
    When the user runs "/claude:plugin ls"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | tools            | project           | alpha@tools | alpha | installed |         | project | 1.0.0   |

  Scenario: A pluginRoot that leaves the marketplace counts as absent
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | sane | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "metadata": { "pluginRoot": "./../tools/plugins" },
        "plugins": [
          { "name": "demo", "source": "demo", "version": "1.0.0" },
          { "name": "sane", "source": "./plugins/sane", "version": "1.0.0" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status      | reasons            | version |
      | tools            | project           | demo@tools | demo | unavailable | unsupported source | 1.0.0   |
      | tools            | project           | sane@tools | sane | available   |                    | 1.0.0   |

  Scenario: An entry with no usable name is left out, and the other plugins stay
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | sane | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "sane", "source": "./plugins/sane", "version": "1.0.0" },
          { "name": "two words", "source": "./plugins/sane", "version": "1.0.0" },
          { "source": "./plugins/sane", "version": "1.0.0" },
          "sane"
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | version |
      | tools            | project           | sane@tools | sane | available |         | 1.0.0   |
    When the user runs "/claude:plugin install sane@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version |
      | tools            | project           | sane@tools | sane | installed |         | project | 1.0.0   |

  Scenario: Pi's terminal shows author text with escape sequences and line breaks as one plain line
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lint | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          {
            "name": "lint",
            "source": "./plugins/lint",
            "version": "1.0.0",
            "description": "\u001b[31mChecks\u001b[0m a file\n  ● fake@tools [user] v9.9.9 (installed)"
          }
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin list tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user]
        ○ lint v1.0.0 (available)
          Checks a file ● fake@tools [user] v9.9.9 (installed)

      Plugin list: 1 success
      """

  Scenario: List shows the display name and the description of plugin.json when the entry has none
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 1.0.0   |
      | gamma | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","displayName":"Alpha Tools","description":"Formats code on every save."}
      """
    Given the published plugin "beta" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"beta","version":"1.0.0","displayName":"Beta Kit","description":"Ignored."}
      """
    Given the published plugin "gamma" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"gamma","version":"1.0.0","displayName":7,"description":"Renames files."}
      """
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          {"name":"alpha","source":"./plugins/alpha","version":"1.0.0"},
          {"name":"beta","source":"./plugins/beta","version":"1.0.0","description":"The text of the entry."},
          {"name":"gamma","source":"./plugins/gamma","version":"1.0.0"}
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin list tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user]
        ○ alpha v1.0.0 (available)
          Alpha Tools -- Formats code on every save.
        ○ beta v1.0.0 (available)
          Beta Kit -- The text of the entry.
        ○ gamma v1.0.0 (available)
          Renames files.

      Plugin list: 3 successes
      """

  Scenario: List shows the texts of plugin.json for an installed plugin, also while it is disabled
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","displayName":"Alpha Tools","description":"Formats code on every save."}
      """
    Given the published plugin "beta" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"beta","version":"1.0.0","description":"Checks the style."}
      """
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install alpha@tools --scope user"
    Given the user has run "/claude:plugin install beta@tools --scope user"
    Given the user has run "/claude:plugin disable beta@tools --scope user"
    When the user runs "/claude:plugin list tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user]
        ● alpha v1.0.0 (installed)
          Alpha Tools -- Formats code on every save.
        ◍ beta v1.0.0 (disabled)
          Checks the style.

      Plugin list: 2 successes
      """

  Scenario: List cuts a long description between two characters and never inside one
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          {"name":"alpha","source":"./plugins/alpha","version":"1.0.0","description":"Checks a text for mathematical letters and names all of them: 𝐀bcdefghijk"}
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin list tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user]
        ○ alpha v1.0.0 (available)
          Checks a text for mathematical letters and names all of them: 𝐀...

      Plugin list: 1 success
      """
