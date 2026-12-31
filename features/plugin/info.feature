Feature: Plugin info

  Info on a plugin shows what a marketplace offers under that name and where
  the plugin is installed. The scenarios run the real extension in a headless
  Pi and use a local marketplace, or a loopback https git host, in place of a published one.

  Scenario: Info on a plugin installed in both scopes shows its installation in each
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-info-cascade |
      | severity     | info                |
      | needs reload | false               |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | plugin id     | plugin name | plugin status | plugin reasons | plugin scope | plugin version | plugin components resolved | plugin components skills |
      | fixtures         | project           | false                          | demo@fixtures | demo        | installed     |                | project      | 1.0.0          | true                       | demo-skill               |
      | fixtures         | user              | false                          | demo@fixtures | demo        | installed     |                | user         | 1.0.0          | true                       | demo-skill               |

  Scenario: Info on an installed plugin shows its installed version, scope, marketplace, and skills
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 2.0.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components resolved     | true          |
      | plugin components skills       | demo-skill    |
      | plugin id                      | demo@fixtures |
      | plugin name                    | demo          |
      | plugin reasons                 |               |
      | plugin scope                   | project       |
      | plugin status                  | installed     |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |

  Scenario: Info on an installed plugin shows what its installation recorded after the plugin's files change (RMV-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event      | matcher |
      | pre  | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "extra" described as "An extra skill." with this body:
      """
      Do the extra thing.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event       | matcher |
      | post | PostToolUse | Read    |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                |
      | marketplace details autoupdate | false                                      |
      | marketplace name               | fixtures                                   |
      | marketplace scope              | project                                    |
      | needs reload                   | false                                      |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}] |
      | plugin components resolved     | true                                       |
      | plugin components skills       | demo-skill                                 |
      | plugin id                      | demo@fixtures                              |
      | plugin name                    | demo                                       |
      | plugin reasons                 |                                            |
      | plugin scope                   | project                                    |
      | plugin status                  | installed                                  |
      | plugin version                 | 1.0.0                                      |
      | severity                       | info                                       |

  Scenario: Info on a plugin that is not installed shows the skills an install would provide
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components resolved     | true          |
      | plugin components skills       | demo-skill    |
      | plugin id                      | demo@fixtures |
      | plugin name                    | demo          |
      | plugin reasons                 |               |
      | plugin status                  | available     |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |

  Scenario: Info shows the description of the marketplace entry
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins with descriptions:
      | name | version | description              |
      | demo | 1.0.0   | Formats the team's notes. |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info               |
      | marketplace details autoupdate | false                     |
      | marketplace name               | fixtures                  |
      | marketplace scope              | project                   |
      | needs reload                   | false                     |
      | plugin components resolved     | true                      |
      | plugin components skills       | demo-skill                |
      | plugin description             | Formats the team's notes. |
      | plugin id                      | demo@fixtures             |
      | plugin name                    | demo                      |
      | plugin reasons                 |                           |
      | plugin status                  | available                 |
      | plugin version                 | 1.0.0                     |
      | severity                       | info                      |

  Scenario: Info on a partially available plugin reports an unsupported component and the skills an install would keep
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info           |
      | marketplace details autoupdate | false                 |
      | marketplace name               | fixtures              |
      | marketplace scope              | project               |
      | needs reload                   | false                 |
      | plugin components resolved     | true                  |
      | plugin components skills       | demo-skill            |
      | plugin id                      | demo@fixtures         |
      | plugin name                    | demo                  |
      | plugin reasons                 | unsupported component |
      | plugin status                  | partially-available   |
      | plugin version                 | 1.0.0                 |
      | severity                       | info                  |

  Scenario: Info on a partially available plugin names the plugins that it depends on
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | demo | 1.0.0   | base         |
      | base | 1.0.0   |              |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info           |
      | marketplace details autoupdate | false                 |
      | marketplace name               | fixtures              |
      | marketplace scope              | project               |
      | needs reload                   | false                 |
      | plugin components resolved     | true                  |
      | plugin components skills       | demo-skill            |
      | plugin dependencies            | base@fixtures         |
      | plugin id                      | demo@fixtures         |
      | plugin name                    | demo                  |
      | plugin reasons                 | unsupported component |
      | plugin status                  | partially-available   |
      | plugin version                 | 1.0.0                 |
      | severity                       | info                  |

  Scenario: Info reports an unknown plugin source as unsupported
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "npmp", "source": { "source": "unknown" }, "version": "1.0.0" }
        ]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info npmp@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info        |
      | marketplace details autoupdate | false              |
      | marketplace name               | fixtures           |
      | marketplace scope              | project            |
      | needs reload                   | false              |
      | plugin components resolved     | false              |
      | plugin id                      | npmp@fixtures      |
      | plugin name                    | npmp               |
      | plugin reasons                 | unsupported source |
      | plugin status                  | unavailable        |
      | plugin version                 | 1.0.0              |
      | severity                       | info               |

  Scenario: Info on a remote plugin that was never fetched leaves its components unresolved and makes no request
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin info ghp@gits"
    Then the result has these fields:
      | kind                           | plugin-info |
      | marketplace details autoupdate | false       |
      | marketplace name               | gits        |
      | marketplace scope              | project     |
      | needs reload                   | false       |
      | plugin components resolved     | false       |
      | plugin id                      | ghp@gits    |
      | plugin name                    | ghp         |
      | plugin reasons                 |             |
      | plugin status                  | remote      |
      | severity                       | info        |
    Then the git host receives no request

  Scenario: Info with --fetch reads the plugin repository and reports its new revision
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin info ghp@gits --fetch"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    When the user runs "/claude:plugin info ghp@gits --fetch"
    Then the result has these fields:
      | kind                           | plugin-info                     |
      | marketplace details autoupdate | false                           |
      | marketplace name               | gits                            |
      | marketplace scope              | project                         |
      | needs reload                   | false                           |
      | plugin clone note              | via-https                       |
      | plugin clone url               | https://github.com/acme/ghp.git |
      | plugin components resolved     | true                            |
      | plugin components skills       | ghp-skill                       |
      | plugin id                      | ghp@gits                        |
      | plugin name                    | ghp                             |
      | plugin reasons                 |                                 |
      | plugin status                  | available                       |
      | plugin version                 | 2.0.0                           |
      | severity                       | info                            |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |

  Scenario: Info without --fetch shows the revision fetched last and makes no request
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin info ghp@gits --fetch"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    When the user runs "/claude:plugin info ghp@gits"
    Then the result has these fields:
      | kind                           | plugin-info |
      | marketplace details autoupdate | false       |
      | marketplace name               | gits        |
      | marketplace scope              | project     |
      | needs reload                   | false       |
      | plugin components resolved     | true        |
      | plugin components skills       | ghp-skill   |
      | plugin id                      | ghp@gits    |
      | plugin name                    | ghp         |
      | plugin reasons                 |             |
      | plugin status                  | available   |
      | plugin version                 | 1.0.0       |
      | severity                       | info        |
    Then the git host receives no request

  Scenario: Info with --fetch on an installed plugin shows the installed revision after the repository moves
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    When the user runs "/claude:plugin info ghp@gits --fetch"
    Then the result has these fields:
      | kind                           | plugin-info                     |
      | marketplace details autoupdate | false                           |
      | marketplace name               | gits                            |
      | marketplace scope              | project                         |
      | needs reload                   | false                           |
      | plugin clone note              | via-https                       |
      | plugin clone url               | https://github.com/acme/ghp.git |
      | plugin components resolved     | true                            |
      | plugin components skills       | ghp-skill                       |
      | plugin id                      | ghp@gits                        |
      | plugin name                    | ghp                             |
      | plugin reasons                 |                                 |
      | plugin scope                   | project                         |
      | plugin status                  | installed                       |
      | plugin version                 | 1.0.0                           |
      | severity                       | info                            |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |

  Scenario: Info on a plugin the marketplace does not offer fails as not in manifest
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info nope@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                    |
      | marketplace details autoupdate | false                          |
      | marketplace name               | fixtures                       |
      | marketplace scope              | project                        |
      | needs reload                   | false                          |
      | plugin components resolved     | true                           |
      | plugin id                      | nope@fixtures                  |
      | plugin name                    | nope                           |
      | plugin reasons                 | not in manifest                |
      | plugin scope                   | project                        |
      | plugin status                  | failed                         |
      | severity                       | error                          |
      | summary                        | A plugin operation has failed. |

  Scenario: Info on a path-source plugin shows the version its plugin.json declares over its entry's
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 2.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0" }]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components resolved     | true          |
      | plugin components skills       | demo-skill    |
      | plugin id                      | demo@fixtures |
      | plugin name                    | demo          |
      | plugin reasons                 |               |
      | plugin status                  | available     |
      | plugin version                 | 2.0.0         |
      | severity                       | info          |

  Scenario: Info names the rule that a plugin.json name breaks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo\u202e", "version": "1.0.0" }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project] <no autoupdate>
        ⊘ demo v1.0.0 (unavailable) {invalid manifest}
          skills: demo-skill
          note: refused plugin.json name: must not contain a space, a control character, or a direction character (U+202E)
      """

  Scenario: A plugin whose plugin.json has a syntax error reads as unparseable
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo",
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons     | version |
      | fixtures         | project           | demo@fixtures | demo | unavailable | unparseable | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project] <no autoupdate>
        ⊘ demo v1.0.0 (unavailable) {unparseable}
          skills: demo-skill
          note: plugin.json is not valid JSON
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons     | cause chain                   | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | unparseable | plugin.json is not valid JSON | false           |       |                  |

  Scenario: Info on a path-source plugin whose directory is missing names it unavailable as source missing
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "ghost", "source": "./plugins/ghost", "version": "1.0.0" }]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info ghost@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info    |
      | marketplace details autoupdate | false          |
      | marketplace name               | fixtures       |
      | marketplace scope              | project        |
      | needs reload                   | false          |
      | plugin components resolved     | true           |
      | plugin id                      | ghost@fixtures |
      | plugin name                    | ghost          |
      | plugin reasons                 | source missing |
      | plugin status                  | unavailable    |
      | plugin version                 | 1.0.0          |
      | severity                       | info           |

  Scenario: Info with --fetch on a plugin never fetched clones its repository with one request round
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin info ghp@gits --fetch"
    Then the result has these fields:
      | kind                           | plugin-info                     |
      | marketplace details autoupdate | false                           |
      | marketplace name               | gits                            |
      | marketplace scope              | project                         |
      | needs reload                   | false                           |
      | plugin clone note              | via-https                       |
      | plugin clone url               | https://github.com/acme/ghp.git |
      | plugin components resolved     | true                            |
      | plugin components skills       | ghp-skill                       |
      | plugin id                      | ghp@gits                        |
      | plugin name                    | ghp                             |
      | plugin reasons                 |                                 |
      | plugin status                  | available                       |
      | plugin version                 | 1.0.0                           |
      | severity                       | info                            |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |

  Scenario: Info with --fetch on a plugin the git host answers with 404 names it source missing
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host answers 404 for the plugin "ghp"
    When the user runs "/claude:plugin info ghp@gits --fetch"
    Then the result has these fields:
      | kind                           | plugin-info                     |
      | marketplace details autoupdate | false                           |
      | marketplace name               | gits                            |
      | marketplace scope              | project                         |
      | needs reload                   | false                           |
      | plugin clone note              | via-https                       |
      | plugin clone url               | https://github.com/acme/ghp.git |
      | plugin components resolved     | false                           |
      | plugin id                      | ghp@gits                        |
      | plugin name                    | ghp                             |
      | plugin reasons                 | source missing                  |
      | plugin status                  | remote                          |
      | severity                       | info                            |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 404    |

  Scenario: Info with --fetch while another process holds the state lock fails as lock held
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given another process holds the state lock of the project scope
    When the user runs "/claude:plugin info ghp@gits --fetch"
    Then the result has these fields:
      | kind                           | plugin-info                    |
      | marketplace details autoupdate | false                          |
      | marketplace name               | gits                           |
      | marketplace scope              | project                        |
      | needs reload                   | false                          |
      | plugin components resolved     | true                           |
      | plugin id                      | ghp@gits                       |
      | plugin name                    | ghp                            |
      | plugin reasons                 | lock held                      |
      | plugin scope                   | project                        |
      | plugin status                  | failed                         |
      | severity                       | error                          |
      | summary                        | A plugin operation has failed. |
    Then the git host receives no request

  Scenario: Info on an installed plugin lists its skills, commands, agents, hooks, and workflows
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "commands/hello.md" with this text:
      """
      ---
      description: Says hello.
      ---

      Say hello.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/reviewer.md" with this text:
      """
      ---
      name: reviewer
      description: Reviews a change.
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event      | matcher |
      | pre  | PreToolUse | Bash    |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "nightly" described as "Runs every night." that returns "Done."
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin info demo@fixtures --scope project"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                         |
      | marketplace details autoupdate | false                                                                                               |
      | marketplace name               | fixtures                                                                                            |
      | marketplace scope              | project                                                                                             |
      | needs reload                   | false                                                                                               |
      | plugin components agents       | pi-claude-marketplace-demo-reviewer                                                                 |
      | plugin components commands     | demo:hello                                                                                          |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}]                                                           |
      | plugin components resolved     | true                                                                                                |
      | plugin components skills       | demo-skill                                                                                          |
      | plugin components workflows    | demo:nightly                                                                                        |
      | plugin id                      | demo@fixtures                                                                                       |
      | plugin name                    | demo                                                                                                |
      | plugin reasons                 |                                                                                                     |
      | plugin requires                | [{"companion":"pi-dynamic-workflows","missing":false},{"companion":"pi-subagents","missing":false}] |
      | plugin scope                   | project                                                                                             |
      | plugin status                  | installed                                                                                           |
      | plugin version                 | 1.0.0                                                                                               |
      | severity                       | info                                                                                                |

  Scenario: Info gives author text with escape sequences and line breaks as one plain line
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
            "description": "\u001b[31mChecks\u001b[0m a file\n    note: safe"
          }
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin info lint@tools"
    Then the result has these fields:
      | kind                           | plugin-info              |
      | marketplace details autoupdate | false                    |
      | marketplace name               | tools                    |
      | marketplace scope              | user                     |
      | needs reload                   | false                    |
      | plugin components resolved     | true                     |
      | plugin components skills       | lint-skill               |
      | plugin description             | Checks a file note: safe |
      | plugin id                      | lint@tools               |
      | plugin name                    | lint                     |
      | plugin reasons                 |                          |
      | plugin status                  | available                |
      | plugin version                 | 1.0.0                    |
      | severity                       | info                     |

  Scenario: Info names the plugin whose hooks run instead
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
    Given the published plugin "audit" of the marketplace "shared" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"demo","version":"1.0.0"}
      """
    Given the published plugin "audit" of the marketplace "shared" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | watch | PreToolUse | Bash    |
    Given the marketplace "shared" is added to the project scope
    Given the user has run "/claude:plugin install audit@shared --scope project", which did not fail
    When the user runs "/claude:plugin info audit@shared"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                           |
      | marketplace details autoupdate | false                                                                                                                                                                 |
      | marketplace name               | shared                                                                                                                                                                |
      | marketplace scope              | project                                                                                                                                                               |
      | needs reload                   | false                                                                                                                                                                 |
      | plugin component prefix        | demo                                                                                                                                                                  |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}]                                                                                                                             |
      | plugin components resolved     | true                                                                                                                                                                  |
      | plugin components skills       | demo-audit-skill                                                                                                                                                      |
      | plugin id                      | audit@shared                                                                                                                                                          |
      | plugin name                    | audit                                                                                                                                                                 |
      | plugin notes                   | the hooks do not run: "demo" is also the name of demo@fixtures [project], and one plugin per name runs its hooks. Disable or uninstall the copy that you do not need. |
      | plugin reasons                 |                                                                                                                                                                       |
      | plugin scope                   | project                                                                                                                                                               |
      | plugin status                  | installed                                                                                                                                                             |
      | plugin version                 | 1.0.0                                                                                                                                                                 |
      | severity                       | info                                                                                                                                                                  |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                               |
      | marketplace details autoupdate | false                                     |
      | marketplace name               | fixtures                                  |
      | marketplace scope              | project                                   |
      | needs reload                   | false                                     |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}] |
      | plugin components resolved     | true                                      |
      | plugin components skills       | demo-skill                                |
      | plugin id                      | demo@fixtures                             |
      | plugin name                    | demo                                      |
      | plugin reasons                 |                                           |
      | plugin scope                   | project                                   |
      | plugin status                  | installed                                 |
      | plugin version                 | 1.0.0                                     |
      | severity                       | info                                      |

  Scenario: Info shows the display name, author, links, license, keywords, category, and tags of a plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","description":"Formats code on every save.","displayName":"Alpha Tools","author":{"name":"Ann Author","email":"ann@example.com","url":"https://ann.example"},"homepage":"https://example.com/alpha","repository":"https://github.com/acme/alpha","license":"MIT","keywords":["format","style"]}
      """
    Given the marketplace "tools" publishes this manifest:
      """
      {"name":"tools","owner":{"name":"features"},"plugins":[{"name":"alpha","source":"./plugins/alpha","version":"1.0.0","category":"development","tags":["beta","tools"]}]}
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin info alpha@tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user] <no autoupdate>
        ○ alpha v1.0.0 (available)
          Formats code on every save.
          display name: Alpha Tools
          author: Ann Author <ann@example.com> (https://ann.example/)
          homepage: https://example.com/alpha
          repository: https://github.com/acme/alpha
          license: MIT
          keywords: format, style
          category: development
          tags: beta, tools
          skills: alpha-skill
      """

  Scenario: Info names the plugin.json fields that have no effect
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"demo","version":"1.0.0","icon":"logo.svg","supportUrl":"https://example.com","settings":{"model":"opus"},"binaries":{"tool":{"sha256":"ab"}},"category":"tools","tags":[],"logo":"logo.svg","readme":"README.md","main":"index.js","files":[],"scripts":{},"bin":{},"capabilities":[],"id":"demo"}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                              |
      | marketplace details autoupdate | false                                                                                                                                    |
      | marketplace name               | fixtures                                                                                                                                 |
      | marketplace scope              | user                                                                                                                                     |
      | needs reload                   | false                                                                                                                                    |
      | plugin components resolved     | true                                                                                                                                     |
      | plugin components skills       | demo-skill                                                                                                                               |
      | plugin id                      | demo@fixtures                                                                                                                            |
      | plugin name                    | demo                                                                                                                                     |
      | plugin notes                   | plugin.json has fields that have no effect here: settings, binaries, category, tags, logo, readme, main, files, scripts, bin, and 2 more |
      | plugin reasons                 |                                                                                                                                          |
      | plugin status                  | available                                                                                                                                |
      | plugin version                 | 1.0.0                                                                                                                                    |
      | severity                       | info                                                                                                                                     |

  Scenario: The entry's display fields win over plugin.json one by one, before and after the install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","description":"Formats code on every save.","displayName":"Alpha Tools","author":{"name":"Ann Author","email":"ann@example.com","url":"https://ann.example"},"homepage":"https://example.com/alpha","repository":"https://github.com/acme/alpha","license":"MIT","keywords":["format","style"],"category":"ignored","tags":["ignored"]}
      """
    Given the marketplace "tools" publishes this manifest:
      """
      {"name":"tools","owner":{"name":"features"},"plugins":[{"name":"alpha","source":"./plugins/alpha","version":"1.0.0","displayName":"Name of the entry","description":"","author":{"name":"Ben Editor"},"homepage":"https://example.com/entry","keywords":["lint"]}]}
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin info alpha@tools"
    Then the result has these fields:
      | kind                           | plugin-info                                                     |
      | marketplace details autoupdate | false                                                           |
      | marketplace name               | tools                                                           |
      | marketplace scope              | user                                                            |
      | needs reload                   | false                                                           |
      | plugin author name             | Ben Editor                                                      |
      | plugin components resolved     | true                                                            |
      | plugin components skills       | alpha-skill                                                     |
      | plugin description             | Formats code on every save.                                     |
      | plugin display name            | Name of the entry                                               |
      | plugin homepage                | https://example.com/entry                                       |
      | plugin id                      | alpha@tools                                                     |
      | plugin keywords                | lint                                                            |
      | plugin license                 | MIT                                                             |
      | plugin name                    | alpha                                                           |
      | plugin notes                   | plugin.json has fields that have no effect here: category, tags |
      | plugin reasons                 |                                                                 |
      | plugin repository              | https://github.com/acme/alpha                                   |
      | plugin status                  | available                                                       |
      | plugin version                 | 1.0.0                                                           |
      | severity                       | info                                                            |
    When the user runs "/claude:plugin install alpha@tools --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope | version |
      | tools            | user              | alpha@tools | alpha | installed |         | user  | 1.0.0   |
    When the user runs "/claude:plugin info alpha@tools"
    Then the result has these fields:
      | kind                           | plugin-info                                                     |
      | marketplace details autoupdate | false                                                           |
      | marketplace name               | tools                                                           |
      | marketplace scope              | user                                                            |
      | needs reload                   | false                                                           |
      | plugin author name             | Ben Editor                                                      |
      | plugin components resolved     | true                                                            |
      | plugin components skills       | alpha-skill                                                     |
      | plugin description             | Formats code on every save.                                     |
      | plugin display name            | Name of the entry                                               |
      | plugin homepage                | https://example.com/entry                                       |
      | plugin id                      | alpha@tools                                                     |
      | plugin keywords                | lint                                                            |
      | plugin license                 | MIT                                                             |
      | plugin name                    | alpha                                                           |
      | plugin notes                   | plugin.json has fields that have no effect here: category, tags |
      | plugin reasons                 |                                                                 |
      | plugin repository              | https://github.com/acme/alpha                                   |
      | plugin scope                   | user                                                            |
      | plugin status                  | installed                                                       |
      | plugin version                 | 1.0.0                                                           |
      | severity                       | info                                                            |

  Scenario: A display field of a wrong type in plugin.json is not shown, and the plugin stays available
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","description":"Formats code on every save.","displayName":7,"author":"Ann Author","homepage":"javascript:alert(1)","repository":"https://user:token@github.com/acme/alpha","license":["MIT"],"keywords":"format"}
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin info alpha@tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user] <no autoupdate>
        ○ alpha v1.0.0 (available)
          Formats code on every save.
          skills: alpha-skill
      """

  Scenario: Info shows nothing of a plugin.json that links outside the plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","displayName":"Hidden","license":"MIT","dependencies":7}
      """
    Given the published plugin "alpha" of the marketplace "tools" links its manifest to a file outside the marketplace
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin info alpha@tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user] <no autoupdate>
        ⊘ alpha v1.0.0 (unavailable) {unreadable manifest}
          skills: alpha-skill
      """

  Scenario: Info of a plugin that the catalog dropped reads the installed copy
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","description":"Formats code.","displayName":"Alpha Tools","license":"MIT"}
      """
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install alpha@tools --scope user"
    Given the marketplace "tools" publishes this manifest:
      """
      {"name":"tools","owner":{"name":"features"},"plugins":[]}
      """
    When the user runs "/claude:plugin info alpha@tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user] <no autoupdate>
        ● alpha v1.0.0 (installed) {not in manifest}
          Formats code.
          display name: Alpha Tools
          license: MIT
          skills: alpha-skill
      """

  Scenario: Info names the prefix of a plugin's components when plugin.json has another name
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"kit","version":"1.0.0"}
      """
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install alpha@tools --scope user"
    When the user runs "/claude:plugin info alpha@tools" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user] <no autoupdate>
        ● alpha v1.0.0 (installed)
          component prefix: kit
          skills: kit-alpha-skill
      """

  Scenario: Info lists a shared command under the name of its link
    Given the marketplace "fixtures" is published as a url source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" has the file "shared/check.md" at its root with this text:
      """
      Check the sources.
      """
    Given the marketplace "fixtures" has a link at "plugins/demo/commands/.lint.md" to "../../../shared/check.md"
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components commands     | .lint         |
      | plugin components resolved     | true          |
      | plugin components skills       | demo-skill    |
      | plugin id                      | demo@fixtures |
      | plugin name                    | demo          |
      | plugin reasons                 |               |
      | plugin status                  | available     |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |

  Scenario: Info on a malformed plugin skips hooks outside its marketplace
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo",
      """
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" has the file "outside.json" at its root with this text:
      """
      {"hooks":{"Stop":[{"hooks":[{"type":"command","command":"true"}]}]}}
      """
    Given the hooks file "hooks/hooks.json" of the published plugin "demo" of the marketplace "fixtures" is a symbolic link to "../../../../extras/outside.json"
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project] <no autoupdate>
        ⊘ demo v1.0.0 (unavailable) {unparseable}
          skills: demo-skill
          note: plugin.json is not valid JSON
      """
