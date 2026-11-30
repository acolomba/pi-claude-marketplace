Feature: Marketplace submodules

  A marketplace whose plugins live in git submodules fetches only the submodules that hold its plugin files, as
  Claude Code's marketplace clone does (D-SG-39), on every add and every update. A marketplace that is itself one
  plugin fetches every submodule when its files name a path inside one, and none otherwise. A loopback https git
  host serves the marketplace and each submodule repository.

  Scenario Outline: Adding a marketplace fetches only the submodule that holds its plugin
    Given the git repository "alpha" holds these plugins:
      | name  | version | path |
      | alpha | 1.0.0   |      |
    Given the git repository "big" holds these skills:
      | name      | description     | path |
      | big-skill | A skill of big. |      |
    Given the marketplace "tools" is published as a <source kind> source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "alpha", "source": "./plugins/alpha"}]}
      """
    Given the marketplace "tools" holds the git repository "alpha" as a submodule at "plugins/alpha"
    Given the marketplace "tools" holds the git repository "big" as a submodule at "vendor/big"
    When the user runs "/claude:plugin marketplace add <source> --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/alpha.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                   | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin install alpha@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | tools            | project           | alpha@tools | alpha | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command            | description             |
      | /skill:alpha-skill | A skill of alpha 1.0.0. |

    @url
    Examples:
      | source kind | source                            |
      | url         | https://{git host}/acme/tools.git |

  Scenario Outline: Adding a github marketplace fetches only the submodule that holds its plugin and names its clone transport
    Given the git repository "alpha" holds these plugins:
      | name  | version | path |
      | alpha | 1.0.0   |      |
    Given the git repository "big" holds these skills:
      | name      | description     | path |
      | big-skill | A skill of big. |      |
    Given the marketplace "tools" is published as a <source kind> source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "alpha", "source": "./plugins/alpha"}]}
      """
    Given the marketplace "tools" holds the git repository "alpha" as a submodule at "plugins/alpha"
    Given the marketplace "tools" holds the git repository "big" as a submodule at "vendor/big"
    When the user runs "/claude:plugin marketplace add <source> --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status | clone note | clone url                         |
      | tools | project | added  | via-https  | https://github.com/acme/tools.git |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/alpha.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                   | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin install alpha@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | tools            | project           | alpha@tools | alpha | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command            | description             |
      | /skill:alpha-skill | A skill of alpha 1.0.0. |

    @github
    Examples:
      | source kind | source     |
      | github      | acme/tools |

  Scenario: A root plugin whose plugin.json names a path inside a submodule fetches every submodule
    Given the git repository "lib" holds these skills:
      | name      | description     | path |
      | lib-skill | A skill of lib. |      |
    Given the git repository "docs" holds these skills:
      | name       | description      | path |
      | docs-skill | A skill of docs. |      |
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "root", "source": "./", "version": "1.0.0"}]}
      """
    Given the marketplace "tools" has the file ".claude-plugin/plugin.json" at its root with this text:
      """
      {"name": "root", "version": "1.0.0", "commands": "./vendor/lib/commands"}
      """
    Given the marketplace "tools" holds the git repository "lib" as a submodule at "vendor/lib"
    Given the marketplace "tools" holds the git repository "docs" as a submodule at "docs"
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/docs.git/info/refs?service=git-upload-pack  | 200    |
      | POST   | /acme/docs.git/git-upload-pack                    | 200    |
      | POST   | /acme/docs.git/git-upload-pack                    | 200    |
      | GET    | /acme/lib.git/info/refs?service=git-upload-pack   | 200    |
      | POST   | /acme/lib.git/git-upload-pack                     | 200    |
      | POST   | /acme/lib.git/git-upload-pack                     | 200    |

  Scenario: A root plugin whose files name no path inside a submodule fetches none
    Given the git repository "lib" holds these skills:
      | name      | description     | path |
      | lib-skill | A skill of lib. |      |
    Given the git repository "docs" holds these skills:
      | name       | description      | path |
      | docs-skill | A skill of docs. |      |
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "root", "source": "./", "version": "1.0.0"}]}
      """
    Given the marketplace "tools" has the file ".claude-plugin/plugin.json" at its root with this text:
      """
      {"name": "root", "version": "1.0.0", "description": "A plugin at the marketplace root."}
      """
    Given the marketplace "tools" has the file "skills/notes/SKILL.md" at its root with this text:
      """
      ---
      name: notes
      description: Notes of the root plugin.
      ---

      The notes skill.
      """
    Given the marketplace "tools" holds the git repository "lib" as a submodule at "vendor/lib"
    Given the marketplace "tools" holds the git repository "docs" as a submodule at "docs"
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin install root@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version |
      | tools            | project           | root@tools | root | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description               |
      | /skill:root-notes | Notes of the root plugin. |

  Scenario: A plugin that links a skill into a submodule gets that submodule
    Given the git repository "shared" holds these skills:
      | name         | description        | path |
      | shared-skill | A skill of shared. |      |
    Given the git repository "big" holds these skills:
      | name      | description     | path |
      | big-skill | A skill of big. |      |
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "tools" holds the git repository "shared" as a submodule at "vendor/shared"
    Given the marketplace "tools" holds the git repository "big" as a submodule at "vendor/big"
    Given the marketplace "tools" has a link at "plugins/alpha/skills/alpha-skill/shared" to "../../../../vendor/shared"
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the git host receives these requests:
      | method | path                                               | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack  | 200    |
      | POST   | /acme/tools.git/git-upload-pack                    | 200    |
      | POST   | /acme/tools.git/git-upload-pack                    | 200    |
      | GET    | /acme/shared.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/shared.git/git-upload-pack                   | 200    |
      | POST   | /acme/shared.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin install alpha@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | tools            | project           | alpha@tools | alpha | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command            | description             |
      | /skill:alpha-skill | A skill of alpha 1.0.0. |

  Scenario: Updating a marketplace after a plugin moves into another submodule fetches that submodule
    Given the git repository "old" holds these plugins:
      | name | version | path |
      | demo | 1.0.0   |      |
    Given the git repository "new" holds these plugins:
      | name | version | path |
      | demo | 2.0.0   |      |
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "demo", "source": "./plugins/old"}]}
      """
    Given the marketplace "tools" holds the git repository "old" as a submodule at "plugins/old"
    Given the marketplace "tools" holds the git repository "new" as a submodule at "plugins/new"
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "demo", "source": "./plugins/new"}]}
      """
    When the user runs "/claude:plugin marketplace update tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status  |
      | tools | project | updated |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | GET    | /acme/new.git/info/refs?service=git-upload-pack     | 200    |
      | POST   | /acme/new.git/git-upload-pack                       | 200    |
      | POST   | /acme/new.git/git-upload-pack                       | 200    |
    When the user runs "/claude:plugin install demo@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version |
      | tools            | project           | demo@tools | demo | installed |         | project | 2.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 2.0.0. |

  Scenario: Adding a marketplace fails when the submodule that holds its plugin cannot be fetched
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "demo", "source": "./plugins/demo"}]}
      """
    Given the marketplace "tools" holds a submodule at "plugins/demo" from the git repository "missing", which the git host does not have
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                  | marketplace scope | marketplace status | id                                | name                              | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | cause truncated |
      | https://{git host}/acme/tools.git | project           | failed             | https://{git host}/acme/tools.git | https://{git host}/acme/tools.git | failed | source missing | project |       |                  | git submodule update failed: repository-not-found, exit code 1, git printed: plugins/demo'; Cloning into 'demo'...; fatal: repository 'https://{git host}/acme/missing.git/' not found; fatal: clone of 'https://{git host}/acme/missing.git' into submodule path 'demo' failed; Failed to clone 'plugins/demo'. Retry scheduled; Cloning into 'demo'...; fatal: repository 'https://{git host}/acme/missing.git/' not found; fatal: clone of 'https://{git host}/acme/missing.git' into submodule path 'demo' failed; Failed to clone 'plugins/demo' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | GET    | /acme/missing.git/info/refs?service=git-upload-pack | 404    |
      | GET    | /acme/missing.git/info/refs?service=git-upload-pack | 404    |
    Then the project scope holds no marketplace checkout
    Then the project scope holds no git clones
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: Adding a marketplace whose plugin submodule url is a local path is refused
    Given the git repository "demo" holds these plugins:
      | name | version | path |
      | demo | 1.0.0   |      |
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "demo", "source": "./plugins/demo"}]}
      """
    Given the marketplace "tools" holds the git repository "demo" as a submodule at "plugins/demo", named by its absolute path
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                  | marketplace scope | marketplace status | id                                | name                              | status | reasons            | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | cause truncated |
      | https://{git host}/acme/tools.git | project           | failed             | https://{git host}/acme/tools.git | https://{git host}/acme/tools.git | failed | unsupported source | project |       |                  | git submodule update failed: protocol-refused, exit code 1, git printed: Submodule 'plugins/demo' (demo.git) registered for path 'plugins/demo'; Cloning into 'demo'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'plugins/demo'. Retry scheduled; Cloning into 'demo'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'plugins/demo' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
    Then the project scope holds no marketplace checkout
    Then the project scope holds no git clones
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: Updating a marketplace keeps its checkout when the submodule step fails
    Given the git repository "alpha" holds these plugins:
      | name  | version | path |
      | alpha | 1.0.0   |      |
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "alpha", "source": "./plugins/alpha"}]}
      """
    Given the marketplace "tools" holds the git repository "alpha" as a submodule at "plugins/alpha"
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" holds a submodule at "plugins/gone" from the git repository "gone", which the git host does not have
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "alpha", "source": "./plugins/alpha"}, {"name": "gone", "source": "./plugins/gone"}]}
      """
    When the user runs "/claude:plugin marketplace update tools --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id    | name  | status | reasons       | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | cause truncated |
      | tools            | project           | failed             | tools | tools | failed | network error | project |       |                  | Failed to update marketplace "tools"., git submodule update failed: repository-not-found, exit code 1, git printed: ; Cloning into 'alpha'...; Cloning into 'gone'...; fatal: repository 'https://{git host}/acme/gone.git/' not found; fatal: clone of 'https://{git host}/acme/gone.git' into submodule path 'gone' failed; Failed to clone 'plugins/gone'. Retry scheduled; Cloning into 'gone'...; fatal: repository 'https://{git host}/acme/gone.git/' not found; fatal: clone of 'https://{git host}/acme/gone.git' into submodule path 'gone' failed; Failed to clone 'plugins/gone' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | POST   | /acme/tools.git/git-upload-pack                     | 200    |
      | GET    | /acme/alpha.git/info/refs?service=git-upload-pack   | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                     | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                     | 200    |
      | GET    | /acme/gone.git/info/refs?service=git-upload-pack    | 404    |
      | GET    | /acme/gone.git/info/refs?service=git-upload-pack    | 404    |
    When the user runs "/claude:plugin install alpha@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | tools            | project           | alpha@tools | alpha | installed |         | project | 1.0.0   |
    Then the git host receives no request
