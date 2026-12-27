Feature: Plugin git source

  A plugin whose source is a git repository installs from a clone of that repository,
  and the git host's request log shows when Pi reaches the network.
  A loopback https git host serves the plugin repositories.

  Scenario: Installing a plugin from a url source clones its repository from the git host
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version |
      | gits             | project           | urlp@gits | urlp | installed |         | project | 1.0.0   |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:urlp-skill | A skill of urlp 1.0.0. |

  Scenario: Installing a plugin from a git-subdir source clones its repository from the git host
    Given the git repository "mono" holds these plugins:
      | name | version | path         |
      | subp | 1.0.0   | plugins/subp |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | subp | git-subdir  | mono       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install subp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version |
      | gits             | project           | subp@gits | subp | installed |         | project | 1.0.0   |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/mono.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/mono.git/git-upload-pack                   | 200    |
      | POST   | /acme/mono.git/git-upload-pack                   | 200    |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:subp-skill | A skill of subp 1.0.0. |

  Scenario: Installing a plugin from a url source outside github ignores an invalid github base address
    Given pi runs with the github base address "http://example.invalid"
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version |
      | gits             | project           | urlp@gits | urlp | installed |         | project | 1.0.0   |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |

  Scenario: Installing a plugin from a github source clones its repository from the git host and names its clone transport
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | scope   | version | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | installed |         | project | 1.0.0   | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:ghp-skill | A skill of ghp 1.0.0. |

  Scenario: Installing a plugin from an http:// github address names its clone as http
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" publishes this manifest:
      """
      {
        "name": "gits",
        "owner": { "name": "features" },
        "plugins": [
          {
            "name": "ghp",
            "source": { "source": "url", "url": "http://github.com/acme/ghp.git" }
          }
        ]
      }
      """
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | scope   | version | clone note | clone url                      |
      | gits             | project           | ghp@gits | ghp  | installed |         | project | 1.0.0   | via-http   | http://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |

  Scenario Outline: Installing a plugin whose source is a text without a leading ./ is refused and asks no git host
    Given the git repository "widgets" holds these plugins:
      | name    | version | path |
      | widgets | 1.0.0   |      |
    Given the user's ssh is denied for "github.com"
    Given pi runs with github's requests routed to the git host
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name":"tools","owner":{"name":"features"},"plugins":[{"name":"widgets","source":"<entry source>","version":"1.0.0"}]}
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install widgets@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name    | status      | reasons            |
      | tools            | project           | widgets@tools | widgets | unavailable | unsupported source |
    Then the project scope has no installed plugins
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the user's ssh receives no launch
    Then the git host receives no request

    Examples:
      | entry source                             |
      | acme/widgets                             |
      | https://github.com/acme/widgets          |
      | https://github.com/acme/widgets.git#main |

  Scenario: The plugin list shows a plugin whose source lacks its leading ./ as unavailable beside the other plugins of the catalog
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {"name":"tools","owner":{"name":"features"},"plugins":[{"name":"bare","source":"plugins/demo","version":"1.0.0"},{"name":"demo","source":"./plugins/demo","version":"1.0.0"}]}
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status      | reasons            | version |
      | tools            | project           | bare@tools | bare | unavailable | unsupported source | 1.0.0   |
      | tools            | project           | demo@tools | demo | available   |                    | 1.0.0   |
    Then the git host receives no request

  Scenario: Updating a plugin whose entry now has a source without a leading ./ clones nothing and keeps the installed version
    Given the git repository "widgets" holds these plugins:
      | name    | version | path |
      | widgets | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins from git repositories:
      | name    | source kind | repository | pinned |
      | widgets | github      | widgets    | false  |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install widgets@tools --scope project"
    Given the git repository "widgets" holds these plugins:
      | name    | version | path |
      | widgets | 2.0.0   |      |
    Given the marketplace "tools" publishes this manifest:
      """
      {"name":"tools","owner":{"name":"features"},"plugins":[{"name":"widgets","source":"acme/widgets"}]}
      """
    When the user runs "/claude:plugin update widgets@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name    | status  | reasons               | scope   | version |
      | tools            | project           | widgets@tools | widgets | skipped | no longer installable | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | widgets@tools | 1.0.0   | true    |
    Then the git host receives no request

  Scenario: Installing a github plugin whose entry installs it disabled names its clone on the disabled row
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" publishes this manifest:
      """
      {
        "name": "gits",
        "owner": { "name": "features" },
        "plugins": [
          {
            "name": "ghp",
            "source": { "source": "github", "repo": "acme/ghp" },
            "defaultEnabled": false
          }
        ]
      }
      """
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status   | reasons           | scope   | version | hint   | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | disabled | installs disabled | project | 1.0.0   | enable | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |

  Scenario: A plugin pinned to the commit another installed plugin was cloned at installs with no request
    Given the git repository "mono" holds these plugins:
      | name | version | path         |
      | subp | 1.0.0   | plugins/subp |
      | subq | 1.0.0   | plugins/subq |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | subp | git-subdir  | mono       | true   |
      | subq | git-subdir  | mono       | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install subp@gits --scope project"
    When the user runs "/claude:plugin install subq@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version |
      | gits             | project           | subq@gits | subq | installed |         | project | 1.0.0   |
    Then the git host receives no request

  Scenario: A plugin whose commit a mirror an earlier version made already holds installs from a copy of the mirror with its linked skill as a link
    Given the git repository "mono" holds these plugins:
      | name | version | path         |
      | subp | 1.0.0   | plugins/subp |
      | subq | 1.0.0   | plugins/subq |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | subp | git-subdir  | mono       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install subp@gits --scope project"
    Given the plugin "subq" of the git repository "mono" links a file of its skill to another file of the skill
    Given the user has run "/claude:plugin fetch subp@gits --scope project"
    Given the plugin mirror of the git repository "mono" in the project scope has the git settings an earlier version made
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | subq | git-subdir  | mono       | false  |
    When the user runs "/claude:plugin install subq@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version |
      | gits             | project           | subq@gits | subq | installed |         | project | 1.0.0   |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/mono.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/mono.git/git-upload-pack                   | 200    |
    Then the git-source plugin "subq" installed in the project scope runs revision 2 of its repository
    Then the staged skill "subq-skill" of the project scope holds these supporting files:
      | file       | text               |
      | linked.txt | -> notes.txt       |
      | notes.txt  | The notes of subq. |

  Scenario: Uninstalling one of two plugins pinned to one commit keeps the clone the other still uses
    Given the git repository "mono" holds these plugins:
      | name | version | path         |
      | subp | 1.0.0   | plugins/subp |
      | subq | 1.0.0   | plugins/subq |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | subp | git-subdir  | mono       | true   |
      | subq | git-subdir  | mono       | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install subp@gits --scope project"
    Given the user has run "/claude:plugin install subq@gits --scope project"
    When the user runs "/claude:plugin uninstall subp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons | scope   | version |
      | gits             | project           | subp@gits | subp | uninstalled |         | project | 1.0.0   |
    Then the project scope holds these git clones:
      | clone  | origin                           | revision          |
      | plugin | https://{git host}/acme/mono.git | {mono revision 1} |

  Scenario: Uninstalling the only installation of a git-source plugin removes its clone
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    When the user runs "/claude:plugin uninstall ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | version |
      | gits             | project           | ghp@gits | ghp  | uninstalled |         | project | 1.0.0   |
    Then the project scope holds no git clones

  Scenario Outline: An install fails as <reason> when the git host <refusal> and leaves nothing behind
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host <refusal> for the plugin "ghp"
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | reasons  | scope   | leaks | rollback partial | cause chain   | cause truncated | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | failed | <reason> | project |       |                  | <cause chain> | false           | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status   |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | <status> |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones
    When the user reloads pi
    Then the session offers no skills

    Examples:
      | refusal              | reason              | status  | cause chain                                                                                                                                                                                                                                     |
      | answers 404          | source missing      | 404     | git clone --depth failed: repository-not-found, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git                       |
      | drops the connection | network unreachable | dropped | git clone --depth failed: network, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git            |
      | answers 503          | network error       | 503     | git clone --depth failed: network, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git |

  Scenario: An install fails as authentication required when the git host asks for a credential the user has not stored, and says how to give git a credential
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host requires the user "alice" with the password "secret" for the plugin "ghp"
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | reasons                 | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | cause truncated | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | failed | authentication required | project |       |                  | git clone --depth failed: https-auth, exit code 128, HTTPS authentication with {git host} failed. Make sure that your git credential helper has a valid credential for {git host}, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds., git printed: {git output}, fetched https://{git host}/acme/ghp.git | false           | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 401    |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones
    When the user reloads pi
    Then the session offers no skills

  Scenario Outline: Enabling a plugin whose clone is gone fails as <reason> when the git host <refusal>, as installing it does
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the user has run "/claude:plugin disable ghp@gits --scope project"
    Given the cached clones of git plugins in the project scope are deleted
    Given the git host <refusal> for the plugin "ghp"
    When the user runs "/claude:plugin enable ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | reasons  | scope   | version | leaks | rollback partial | cause chain   | cause truncated | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | failed | <reason> | project | 1.0.0   |       |                  | <cause chain> | false           | via-https  | https://github.com/acme/ghp.git |
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | ghp@gits | 1.0.0   | false   |

    Examples:
      | refusal                                              | reason                  | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
      | answers 404                                          | source missing          | git clone --depth failed: repository-not-found, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | drops the connection                                 | network unreachable     | git clone --depth failed: network, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git                                                                                                                                                                                                                                                                                                                                                                                                                        |
      | answers 503                                          | network error           | git clone --depth failed: network, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git                                                                                                                                                                                                                                                                                                                                                                                                             |
      | requires the user "alice" with the password "secret" | authentication required | git clone --depth failed: https-auth, exit code 128, HTTPS authentication with {git host} failed. Make sure that your git credential helper has a valid credential for {git host}, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds., git printed: {git output}, fetched https://{git host}/acme/ghp.git |

  Scenario Outline: An install fails on the dependency as <reason> when the git host <refusal> for the dependency and installs nothing
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | ghp          |
      | ghp  | 1.0.0   |              |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host <refusal> for the plugin "ghp"
    When the user runs "/claude:plugin install app@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | Some plugin operations have failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name     | status | reasons           | scope   | leaks | rollback partial | cause chain   | cause truncated | clone note | clone url                       |
      | gits             | project           | app@gits | app      | failed | dependency failed | project |       |                  |               |                 |            |                                 |
      | gits             | project           | ghp@gits | ghp@gits | failed | <reason>          | project |       |                  | <cause chain> | false           | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status   |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | <status> |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

    Examples:
      | refusal              | reason              | status  | cause chain                                                                                                                                                                                                                                     |
      | answers 404          | source missing      | 404     | git clone --depth failed: repository-not-found, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git                       |
      | drops the connection | network unreachable | dropped | git clone --depth failed: network, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git            |
      | answers 503          | network error       | 503     | git clone --depth failed: network, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git |

  Scenario Outline: An install fails on a constrained dependency as <reason> when the git host <refusal> while its tags are read and installs nothing
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | ghp@^1.0.0   |
      | ghp  | 1.0.0   |              |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host <refusal> for the plugin "ghp"
    When the user runs "/claude:plugin install app@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | Some plugin operations have failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name     | status | reasons           | scope   | leaks | rollback partial | cause chain                                                           | cause truncated |
      | gits             | project           | app@gits | app      | failed | dependency failed | project |       |                  |                                                                       |                 |
      | gits             | project           | ghp@gits | ghp@gits | failed | <reason>          | project |       |                  | Dependency "ghp@gits" could not be checked against ^1.0.0 (<reason>). | false           |
    Then the git host receives these requests:
      | method | path                                            | status   |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | <status> |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

    Examples:
      | refusal              | reason              | status  |
      | answers 404          | source missing      | 404     |
      | drops the connection | network unreachable | dropped |
      | answers 503          | network error       | 503     |

  Scenario: Apply reports a declared plugin whose clone the git host refuses as source missing, with git's answer
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host answers 404 for the plugin "ghp"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | gits        | ghp    |         |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade      |
      | severity       | error                          |
      | needs reload   | false                          |
      | summary        | A plugin operation has failed. |
      | tally label    | Reconcile                      |
      | tally failures | 1                              |
      | tally warnings | 0                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | reasons        | scope   | leaks | rollback partial | clone note | clone url                       | cause chain                                                                                                                                                                                                               | cause truncated |
      | gits             | project           | ghp@gits | ghp  | failed | source missing | project |       |                  | via-https  | https://github.com/acme/ghp.git | git clone --depth failed: repository-not-found, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git | false           |
    Then the project scope has no installed plugins
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id       | name | status       | reasons | scope   |
      | gits             | project           | ghp@gits | ghp  | will install |         | project |
    Then the session offers no skills

  Scenario: Apply reports a declared plugin whose dependency's clone the git host refuses as dependency failed
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | ghp          |
      | ghp  | 1.0.0   |              |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host answers 404 for the plugin "ghp"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | gits        | app    |         |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade      |
      | severity       | error                          |
      | needs reload   | false                          |
      | summary        | A plugin operation has failed. |
      | tally label    | Reconcile                      |
      | tally failures | 1                              |
      | tally warnings | 0                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | reasons           | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                               | cause truncated |
      | gits             | project           | app@gits | app  | failed | dependency failed | project |       |                  | git clone --depth failed: repository-not-found, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git | false           |
    Then the project scope has no installed plugins
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id       | name | status       | reasons | scope   |
      | gits             | project           | app@gits | app  | will install |         | project |
    Then the session offers no skills

  Scenario: An install of a plugin pinned to a commit its repository lacks fails as source missing and leaves nothing behind
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
    Given the marketplace "gits" pins the plugin "ghp" to a commit its repository lacks
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                       | cause truncated | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | failed | source missing | project |       |                  | git checkout -f failed: commit-missing, exit code 128, git printed: {git output}                  | false           | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

  Scenario: A pinned plugin whose git host refuses fetches by SHA installs through the unshallow fallback
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" pins the plugin "ghp" to the commit "{ghp commit 1}"
    Given the git host refuses fetches by sha for the plugin "ghp"
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | scope   | version | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | installed |         | project | 1.0.0   | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
    Then the git-source plugin "ghp" installed in the project scope runs revision 1 of its repository
    When the user starts a new pi session
    Then the session offers these skills:
      | command          | description           |
      | /skill:ghp-skill | A skill of ghp 1.0.0. |

  Scenario: Installing a plugin pinned to an abbreviated commit is refused before git runs
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" pins the plugin "urlp" to the commit "{urlp revision 1}"
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons            |
      | gits             | project           | urlp@gits | urlp | unavailable | unsupported source |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones
    Then the git host receives no request

  Scenario: Installing a plugin whose ref starts with a dash is refused before git runs
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" names the ref "-x" for the plugin "urlp"
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons            |
      | gits             | project           | urlp@gits | urlp | unavailable | unsupported source |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones
    Then the git host receives no request

  Scenario: A plugin pinned to a commit only a tag reaches installs through the clone of the ref the marketplace names
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" has a revision only the tag "v2.0.0" reaches, holding these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
    Given the marketplace "gits" names the ref "main" for the plugin "ghp"
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | scope   | version | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | installed |         | project | 2.0.0   | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
    Then the git-source plugin "ghp" installed in the project scope runs revision 2 of its repository
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:ghp-skill | A skill of ghp 2.0.0. |

  Scenario: Clone cleanup keeps an installed plugin's copy and mirror and removes a mirror no installation uses
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install demo@gits --scope project"
    Given the user has run "/claude:plugin install urlp@gits --scope project"
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
    When the user runs "/claude:plugin uninstall demo@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons | scope   | version |
      | gits             | project           | demo@gits | demo | uninstalled |         | project | 1.0.0   |
    Then the project scope holds these git clones:
      | clone  | origin                           | revision          |
      | plugin | https://{git host}/acme/urlp.git | {urlp revision 1} |
      | plugin | https://{git host}/acme/urlp.git | {urlp revision 1} |
    Then the git-source plugin "urlp" installed in the project scope runs revision 1 of its repository

  Scenario: Installation records expose git revisions
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git-source plugin "ghp" of the git repository "ghp" declares no version
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install ghp@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | scope   | version          | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | installed |         | project | {ghp revision 2} | via-https  | https://github.com/acme/ghp.git |
    Then the installation record of the project scope holds these plugins:
      | id       | version          | enabled |
      | ghp@gits | {ghp revision 2} | true    |
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | scope   | version          |
      | gits             | project           | ghp@gits | ghp  | installed |         | project | {ghp revision 2} |
    When the user runs "/claude:plugin info ghp@gits"
    Then the result has these fields:
      | kind                           | plugin-info      |
      | marketplace details autoupdate | false            |
      | marketplace name               | gits             |
      | marketplace scope              | project          |
      | needs reload                   | false            |
      | plugin components resolved     | true             |
      | plugin components skills       | ghp-skill        |
      | plugin id                      | ghp@gits         |
      | plugin name                    | ghp              |
      | plugin reasons                 |                  |
      | plugin scope                   | project          |
      | plugin status                  | installed        |
      | plugin version                 | {ghp revision 2} |
      | severity                       | info             |

  Scenario: A git-subdir plugin that declares no version records its commit and a hash of its path
    Given the git repository "mono" holds these plugins:
      | name | version | path         |
      | subp | 1.0.0   | plugins/subp |
    Given the git-source plugin "subp" of the git repository "mono" declares no version
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | subp | git-subdir  | mono       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install subp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version                    |
      | gits             | project           | subp@gits | subp | installed |         | project | {mono revision 2}-3989e95a |

  Scenario: A pinned plugin of the anthropic-plugin-directory marketplace records its version with its pin
    Given the git repository "dirp" holds these plugins:
      | name | version | path |
      | dirp | 1.0.0   |      |
    Given the marketplace "anthropic-plugin-directory" is published by the anthropics organization
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | github      | dirp       | true   |
    Given the marketplace "anthropic-plugin-directory" is added to the project scope
    When the user runs "/claude:plugin install dirp@anthropic-plugin-directory --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name           | marketplace scope | id                              | name | status    | reasons | scope   | version                 | clone note | clone url                        |
      | anthropic-plugin-directory | project           | dirp@anthropic-plugin-directory | dirp | installed |         | project | 1.0.0-{dirp revision 1} | via-https  | https://github.com/acme/dirp.git |

  Scenario: A pinned plugin of the anthropic-plugin-directory marketplace lists as installed, not upgradable
    Given the git repository "dirp" holds these plugins:
      | name | version | path |
      | dirp | 1.0.0   |      |
    Given the marketplace "anthropic-plugin-directory" is published by the anthropics organization
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | github      | dirp       | true   |
    Given the marketplace "anthropic-plugin-directory" is added to the project scope
    Given the user has run "/claude:plugin install dirp@anthropic-plugin-directory --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name           | marketplace scope | id                              | name | status    | reasons | scope   | version                 |
      | anthropic-plugin-directory | project           | dirp@anthropic-plugin-directory | dirp | installed |         | project | 1.0.0-{dirp revision 1} |

  Scenario: Installing a git-source plugin whose manifest links outside its plugin directory refuses it and installs nothing
    Given the git repository "app" holds these plugins:
      | name | version | path | dependencies |
      | app  | 1.0.0   |      | lib          |
    Given the git repository "app" links the manifest of the plugin "app" to a file outside the repository
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.2.0   |              |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | url         | app        | true   |
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons             |
      | tools            | project           | app@tools | app  | unavailable | unreadable manifest |
    Then the project scope has no installed plugins
    Then the project scope holds these git clones:
      | clone  | origin                          | revision         |
      | plugin | https://{git host}/acme/app.git | {app revision 2} |

  Scenario Outline: Installing a <plugin source kind> plugin whose source names a ref installs the release of that ref
    Given the git repository "demo" holds these plugins:
      | name | version | path   |
      | demo | 1.0.0   | <path> |
    Given the git repository "demo" has a revision only the tag "v2.0.0" reaches, holding these plugins:
      | name | version | path   |
      | demo | 2.0.0   | <path> |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind          | repository | pinned |
      | demo | <plugin source kind> | demo       | false  |
    Given the marketplace "gits" names the ref "v2.0.0" for the plugin "demo"
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install demo@gits --scope project"
    When the user reloads pi
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | demo@gits | 2.0.0   | true    |
    Then the git-source plugin "demo" installed in the project scope runs revision 2 of its repository
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 2.0.0. |

    Examples:
      | plugin source kind | path         |
      | github             |              |
      | url                |              |
      | git-subdir         | plugins/demo |

  Scenario Outline: Installing a <plugin source kind> plugin whose source names a ref and a sha installs the commit of the sha
    Given the git repository "demo" holds these plugins:
      | name | version | path   |
      | demo | 1.0.0   | <path> |
    Given the git repository "demo" holds these plugins:
      | name | version | path   |
      | demo | 2.0.0   | <path> |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind          | repository | pinned |
      | demo | <plugin source kind> | demo       | false  |
    Given the marketplace "gits" names the ref "main" for the plugin "demo"
    Given the marketplace "gits" pins the plugin "demo" to the commit "{demo commit 1}"
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install demo@gits --scope project"
    When the user reloads pi
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | demo@gits | 1.0.0   | true    |
    Then the git-source plugin "demo" installed in the project scope runs revision 1 of its repository
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

    Examples:
      | plugin source kind | path         |
      | github             |              |
      | url                |              |
      | git-subdir         | plugins/demo |
