Feature: Plugin submodules

  A plugin whose repository holds submodules installs every submodule level from its mirror, as Claude Code's
  plugin clone does (D-SG-36); a git-subdir or commit-pinned plugin gets none (D-SG-37); a submodule URL that names
  a path on disk or a command is refused whatever GIT_ALLOW_PROTOCOL says (D-SG-38). A loopback https git host serves them.

  Scenario: Installing a plugin from a url source whose repository has submodules offers the skills inside them
    Given the git repository "beta" holds these skills:
      | name       | description      | path |
      | beta-skill | A skill of beta. |      |
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "toolkit" holds the git repository "beta" as a submodule at "beta-skill"
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "skills"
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
      | method | path                                                | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | GET    | /acme/toolkit.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | GET    | /acme/beta.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/beta.git/git-upload-pack                      | 200    |
      | POST   | /acme/beta.git/git-upload-pack                      | 200    |
    When the user reloads pi
    Then the session offers these skills:
      | command                 | description       |
      | /skill:urlp-alpha-skill | A skill of alpha. |
      | /skill:urlp-beta-skill  | A skill of beta.  |

  @builtin-only
  Scenario: Pi's built-in MCP registers the mcp server of a plugin whose repository has submodules (D-SG-36, UF-1)
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" adds this .mcp.json to the plugin "urlp":
      """
      {"mcpServers": {"tools": {"command": "node", "args": ["server.js"]}}}
      """
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "skills"
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the user scope
    Given the user has run "/claude:plugin install urlp@gits --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    When the user lists the mcp tools pi offers
    Then pi lists these registered mcp servers:
      | name              |
      | plugin_urlp_tools |

  Scenario: Installing a plugin from a github source whose repository has submodules offers the skills inside them
    Given the git repository "beta" holds these skills:
      | name       | description      | path |
      | beta-skill | A skill of beta. |      |
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "toolkit" holds the git repository "beta" as a submodule at "beta-skill"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" holds the git repository "toolkit" as a submodule at "skills"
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
      | method | path                                                | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack     | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                       | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                       | 200    |
      | GET    | /acme/toolkit.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | GET    | /acme/beta.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/beta.git/git-upload-pack                      | 200    |
      | POST   | /acme/beta.git/git-upload-pack                      | 200    |
    When the user reloads pi
    Then the session offers these skills:
      | command                | description       |
      | /skill:ghp-alpha-skill | A skill of alpha. |
      | /skill:ghp-beta-skill  | A skill of beta.  |

  Scenario: A git-subdir plugin installs without the submodules of its repository
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "mono" holds these plugins:
      | name | version | path         |
      | subp | 1.0.0   | plugins/subp |
    Given the git repository "mono" holds the git repository "toolkit" as a submodule at "plugins/subp/skills"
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
    Then the session offers no skills

  Scenario: A plugin pinned to a commit installs without its submodules, as Claude Code's commit path does
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "skills"
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | true   |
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
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
    When the user reloads pi
    Then the session offers no skills

  Scenario: A pinned plugin of the plugin directory installs without its submodules
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "dirp" holds these plugins:
      | name | version | path |
      | dirp | 1.0.0   |      |
    Given the git repository "dirp" holds the git repository "toolkit" as a submodule at "skills"
    Given the marketplace "anthropic-plugin-directory" is published by the anthropics organization
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | url         | dirp       | true   |
    Given the marketplace "anthropic-plugin-directory" is added to the project scope
    When the user runs "/claude:plugin install dirp@anthropic-plugin-directory --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name           | marketplace scope | id                              | name | status    | reasons | scope   | version                 |
      | anthropic-plugin-directory | project           | dirp@anthropic-plugin-directory | dirp | installed |         | project | 1.0.0-{dirp revision 2} |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/dirp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/dirp.git/git-upload-pack                   | 200    |
      | POST   | /acme/dirp.git/git-upload-pack                   | 200    |
      | GET    | /acme/dirp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/dirp.git/git-upload-pack                   | 200    |
      | POST   | /acme/dirp.git/git-upload-pack                   | 200    |
    When the user reloads pi
    Then the session offers no skills

  Scenario: Installing a plugin after fetching it fills its submodules with no request beyond the freshness check
    Given the git repository "beta" holds these skills:
      | name       | description      | path |
      | beta-skill | A skill of beta. |      |
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "toolkit" holds the git repository "beta" as a submodule at "beta-skill"
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "skills"
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin fetch urlp@gits --scope project"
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
    When the user reloads pi
    Then the session offers these skills:
      | command                 | description       |
      | /skill:urlp-alpha-skill | A skill of alpha. |
      | /skill:urlp-beta-skill  | A skill of beta.  |

  Scenario: Updating a plugin whose repository has submodules re-clones its mirror with them once
    Given the git repository "beta" holds these skills:
      | name       | description      | path |
      | beta-skill | A skill of beta. |      |
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "toolkit" holds the git repository "beta" as a submodule at "beta-skill"
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "skills"
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install urlp@gits --scope project"
    Given the git repository "beta" holds these skills:
      | name       | description            | path |
      | beta-skill | A moved skill of beta. |      |
    Given the git repository "toolkit" holds the git repository "beta" as a submodule at "beta-skill"
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "skills"
    When the user runs "/claude:plugin update urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons | scope   | from  | to    | from commit     | to commit       |
      | gits             | project           | urlp@gits | urlp | updated |         | project | 1.0.0 | 1.0.0 | {urlp commit 2} | {urlp commit 3} |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | GET    | /acme/toolkit.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | GET    | /acme/beta.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/beta.git/git-upload-pack                      | 200    |
      | POST   | /acme/beta.git/git-upload-pack                      | 200    |
    Then the plugin mirror of the git repository "urlp" in the project scope holds these submodules:
      | path              | state       |
      | skills            | checked out |
      | skills/beta-skill | checked out |
    When the user reloads pi
    Then the session offers these skills:
      | command                 | description            |
      | /skill:urlp-alpha-skill | A skill of alpha.      |
      | /skill:urlp-beta-skill  | A moved skill of beta. |

  Scenario: A plugin mirror that an earlier version cloned without submodules gets them on the next install
    Given the git repository "beta" holds these skills:
      | name       | description      | path |
      | beta-skill | A skill of beta. |      |
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "toolkit" holds the git repository "beta" as a submodule at "beta-skill"
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "skills"
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin fetch urlp@gits --scope project"
    Given the plugin mirror of the git repository "urlp" in the project scope has no submodules, as an earlier version cloned it
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version |
      | gits             | project           | urlp@gits | urlp | installed |         | project | 1.0.0   |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | GET    | /acme/toolkit.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | GET    | /acme/beta.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/beta.git/git-upload-pack                      | 200    |
      | POST   | /acme/beta.git/git-upload-pack                      | 200    |
    Then the plugin mirror of the git repository "urlp" in the project scope holds these submodules:
      | path   | state      |
      | skills | not cloned |
    When the user reloads pi
    Then the session offers these skills:
      | command                 | description       |
      | /skill:urlp-alpha-skill | A skill of alpha. |
      | /skill:urlp-beta-skill  | A skill of beta.  |

  Scenario: Installing a plugin whose submodule URL is a file URL is refused
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds a submodule at "skills" with the url "file:///home/author/toolkit.git"
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons            | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | unsupported source | project |       |                  | git clone --depth failed: protocol-refused, exit code 1, git printed: 'mirror-{clone key}'...; Submodule 'skills' (file:///home/author/toolkit.git) registered for path 'skills'; Cloning into 'skills'...; fatal: transport 'file' not allowed; fatal: clone of 'file:///home/author/toolkit.git' into submodule path 'skills' failed; Failed to clone 'skills'. Retry scheduled; Cloning into 'skills'...; fatal: transport 'file' not allowed; fatal: clone of 'file:///home/author/toolkit.git' into submodule path 'skills' failed; Failed to clone 'skills' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

  Scenario: Installing a plugin whose submodule URL is the path of a repository on disk is refused
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "vendored", named by its absolute path
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons            | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | unsupported source | project |       |                  | git clone --depth failed: protocol-refused, exit code 1, git printed: '...; Submodule 'vendored' (toolkit.git) registered for path 'vendored'; Cloning into 'vendored'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'vendored'. Retry scheduled; Cloning into 'vendored'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'vendored' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

  Scenario: A local-path submodule is refused even when GIT_ALLOW_PROTOCOL allows file
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "vendored", named by its absolute path
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given pi runs with the environment variable "GIT_ALLOW_PROTOCOL" set to "https:file"
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons            | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | unsupported source | project |       |                  | git clone --depth failed: protocol-refused, exit code 1, git printed: '...; Submodule 'vendored' (toolkit.git) registered for path 'vendored'; Cloning into 'vendored'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'vendored'. Retry scheduled; Cloning into 'vendored'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'vendored' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

  Scenario: Installing a plugin whose submodule URL runs a command is refused and runs nothing
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds a submodule at "skills" whose url runs a command
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons            | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | unsupported source | project |       |                  | git clone --depth failed: protocol-refused, exit code 1, git printed: bmodule 'skills' (ext::sh -c touch% ~/submodule-command-ran) registered for path 'skills'; Cloning into 'skills'...; fatal: transport 'ext' not allowed; fatal: clone of 'ext::sh -c touch% ~/submodule-command-ran' into submodule path 'skills' failed; Failed to clone 'skills'. Retry scheduled; Cloning into 'skills'...; fatal: transport 'ext' not allowed; fatal: clone of 'ext::sh -c touch% ~/submodule-command-ran' into submodule path 'skills' failed; Failed to clone 'skills' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
    Then the command of the submodule url has not run
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

  Scenario: Installing a plugin whose submodule commit its repository lacks fails as source missing
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "skills", at a commit it does not hold
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                           | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | source missing | project |       |                  | git clone --depth failed: commit-missing, exit code 128, git printed: Cloning into 'mirror-{clone key}'...; Submodule 'skills' (https://{git host}/acme/toolkit.git) registered for path 'skills'; Cloning into 'skills'...; fatal: remote error: upload-pack: not our ref {urlp commit 1}; fatal: Fetched in submodule path 'skills', but it did not contain {urlp commit 1}. Direct fetching of that commit failed. | false           |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | GET    | /acme/toolkit.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | GET    | /acme/toolkit.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | GET    | /acme/toolkit.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
      | POST   | /acme/toolkit.git/git-upload-pack                   | 200    |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

  Scenario: Installing a plugin whose submodule repository is missing fails as source missing
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds a submodule at "skills" from the git repository "missing", which the git host does not have
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | source missing | project |       |                  | git clone --depth failed: repository-not-found, exit code 1, git printed: for path 'skills'; Cloning into 'skills'...; fatal: repository 'https://{git host}/acme/missing.git/' not found; fatal: clone of 'https://{git host}/acme/missing.git' into submodule path 'skills' failed; Failed to clone 'skills'. Retry scheduled; Cloning into 'skills'...; fatal: repository 'https://{git host}/acme/missing.git/' not found; fatal: clone of 'https://{git host}/acme/missing.git' into submodule path 'skills' failed; Failed to clone 'skills' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | GET    | /acme/missing.git/info/refs?service=git-upload-pack | 404    |
      | GET    | /acme/missing.git/info/refs?service=git-upload-pack | 404    |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones

  Scenario: Fetching a plugin whose submodule repository is missing names no status of the plugin's own repository
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds a submodule at "skills" from the git repository "missing", which the git host does not have
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    When the user runs "/claude:plugin fetch urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons        | scope   | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated | leaks | rollback partial |
      | gits             | project           | urlp@gits | urlp | failed | source missing | project | git clone --depth failed: repository-not-found, exit code 1, git printed: for path 'skills'; Cloning into 'skills'...; fatal: repository 'https://{git host}/acme/missing.git/' not found; fatal: clone of 'https://{git host}/acme/missing.git' into submodule path 'skills' failed; Failed to clone 'skills'. Retry scheduled; Cloning into 'skills'...; fatal: repository 'https://{git host}/acme/missing.git/' not found; fatal: clone of 'https://{git host}/acme/missing.git' into submodule path 'skills' failed; Failed to clone 'skills' a second time, aborting | false           |       |                  |
    Then the git host receives these requests:
      | method | path                                                | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack    | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                      | 200    |
      | GET    | /acme/missing.git/info/refs?service=git-upload-pack | 404    |
      | GET    | /acme/missing.git/info/refs?service=git-upload-pack | 404    |
    Then the project scope holds no git clones

  Scenario: Updating a plugin to a revision with a local-path submodule fails as unsupported source and keeps the installed revision
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install urlp@gits --scope project"
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "vendored", named by its absolute path
    When the user runs "/claude:plugin update urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons            | scope   | version | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | unsupported source | project | 1.0.0   |       |                  | git clone --depth failed: protocol-refused, exit code 1, git printed: '...; Submodule 'vendored' (toolkit.git) registered for path 'vendored'; Cloning into 'vendored'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'vendored'. Retry scheduled; Cloning into 'vendored'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'vendored' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
    Then the git-source plugin "urlp" installed in the project scope runs revision 1 of its repository

  Scenario: Applying a config that installs a plugin with a local-path submodule reports it as unsupported source
    Given the git repository "toolkit" holds these skills:
      | name        | description       | path        |
      | alpha-skill | A skill of alpha. | alpha-skill |
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the git repository "urlp" holds the git repository "toolkit" as a submodule at "vendored", named by its absolute path
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | gits        | urlp   |         |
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
      | marketplace name | marketplace scope | id        | name | status | reasons            | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | unsupported source | project |       |                  | git clone --depth failed: protocol-refused, exit code 1, git printed: '...; Submodule 'vendored' (toolkit.git) registered for path 'vendored'; Cloning into 'vendored'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'vendored'. Retry scheduled; Cloning into 'vendored'...; warning: --depth is ignored in local clones; use file:// instead.; fatal: transport 'file' not allowed; fatal: clone of '[redacted path]; Failed to clone 'vendored' a second time, aborting | false           |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
      | POST   | /acme/urlp.git/git-upload-pack                   | 200    |
    Then the project scope has no installed plugins
    Then the project scope holds no git clones
