Feature: Plugin git source update

  An update fetches and installs a git-source plugin's new revision.
  A reinstall uses the cached revision without another request.
  A record without a manifest name represents an earlier installation.

  Scenario: Updating a git-source plugin fetches its new revision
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
    When the user runs "/claude:plugin update ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons | scope   | from  | to    | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | updated |         | project | 1.0.0 | 2.0.0 | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/gits.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/gits.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack  | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                    | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack  | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                    | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                    | 200    |
    Then the project scope holds these git clones:
      | clone       | origin                           | revision         |
      | marketplace | https://{git host}/acme/gits.git |                  |
      | plugin      | https://github.com/acme/ghp.git  | {ghp revision 2} |
      | plugin      | https://github.com/acme/ghp.git  | {ghp revision 2} |
    Then the git-source plugin "ghp" installed in the project scope runs revision 2 of its repository

  Scenario: Updating a plugin to a revision the clone cache already holds makes no request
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
    Given the git repository "mono" holds these plugins:
      | name | version | path         |
      | subp | 2.0.0   | plugins/subp |
      | subq | 2.0.0   | plugins/subq |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | subp | git-subdir  | mono       | true   |
      | subq | git-subdir  | mono       | true   |
    Given the user has run "/claude:plugin update subp@gits --scope project"
    When the user runs "/claude:plugin update subq@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons | scope   | from  | to    |
      | gits             | project           | subq@gits | subq | updated |         | project | 1.0.0 | 2.0.0 |
    Then the git host receives no request
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:subp-skill | A skill of subp 2.0.0. |
      | /skill:subq-skill | A skill of subq 2.0.0. |

  Scenario: Updating a git-source plugin to a new commit with the same declared version keeps the installed commit
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    When the user runs "/claude:plugin update ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons    | scope   | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | skipped | up-to-date | project | via-https  | https://github.com/acme/ghp.git |
    Then the git-source plugin "ghp" installed in the project scope runs revision 1 of its repository
    Then the project scope holds these git clones:
      | clone  | origin                          | revision         |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 1} |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 2} |
    When the user runs "/claude:plugin update ghp@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons    | scope   |
      | gits             | project           | ghp@gits | ghp  | skipped | up-to-date | project |
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |

  Scenario: The version in the marketplace entry holds a git-source plugin whose plugin.json names none
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git-source plugin "ghp" of the git repository "ghp" declares no version
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" publishes this manifest:
      """
      {
        "name": "gits",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "ghp", "version": "1.0.0", "source": { "source": "github", "repo": "acme/ghp" } }
        ]
      }
      """
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git-source plugin "ghp" of the git repository "ghp" declares no version
    When the user runs "/claude:plugin update ghp@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons    | scope   | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | skipped | up-to-date | project | via-https  | https://github.com/acme/ghp.git |
    Then the git-source plugin "ghp" installed in the project scope runs revision 2 of its repository

  Scenario: A git-source plugin with no declared version moves with each commit
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git-source plugin "ghp" of the git repository "ghp" declares no version
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git-source plugin "ghp" of the git repository "ghp" declares no version
    When the user runs "/claude:plugin update ghp@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons | scope   | from             | to               | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | updated |         | project | {ghp revision 2} | {ghp revision 4} | via-https  | https://github.com/acme/ghp.git |
    Then the git-source plugin "ghp" installed in the project scope runs revision 4 of its repository

  Scenario: A lower declared version moves
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    When the user runs "/claude:plugin update ghp@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons | scope   | from  | to    | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | updated |         | project | 2.0.0 | 1.0.0 | via-https  | https://github.com/acme/ghp.git |
    Then the git-source plugin "ghp" installed in the project scope runs revision 2 of its repository

  Scenario: A disabled git-source plugin keeps its commit while its version stays the same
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
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    When the user runs "/claude:plugin update ghp@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons    | scope   | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | skipped | up-to-date | project | via-https  | https://github.com/acme/ghp.git |
    When the user runs "/claude:plugin enable ghp@gits --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | scope   | version |
      | gits             | project           | ghp@gits | ghp  | installed |         | project | 1.0.0   |
    Then the git host receives no request
    Then the git-source plugin "ghp" installed in the project scope runs revision 1 of its repository

  Scenario: Reinstalling a git-source plugin after a fetch installs the fetched revision with no request
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
    When the user runs "/claude:plugin reinstall ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | from  | version |
      | gits             | project           | ghp@gits | ghp  | reinstalled |         | project | 1.0.0 | 2.0.0   |
    Then the git host receives no request
    Then the git-source plugin "ghp" installed in the project scope runs revision 2 of its repository
    Then the project scope holds these git clones:
      | clone  | origin                          | revision         |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 2} |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 2} |

  Scenario: Reinstalling a git-source plugin that a fetch moved to a new commit at the same version names both commits
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
    When the user runs "/claude:plugin reinstall ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | from  | version | from commit    | to commit      |
      | gits             | project           | ghp@gits | ghp  | reinstalled |         | project | 1.0.0 | 1.0.0   | {ghp commit 1} | {ghp commit 2} |
    Then the git host receives no request
    Then the git-source plugin "ghp" installed in the project scope runs revision 2 of its repository

  Scenario: Reinstalling a plugin at a release tag reads the tag from the fetched copy with no request
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" has a revision only the tag "v2.0.0" reaches, holding these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" names the ref "v2.0.0" for the plugin "ghp"
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    When the user runs "/claude:plugin reinstall ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | version |
      | gits             | project           | ghp@gits | ghp  | reinstalled |         | project | 2.0.0   |
    Then the git host receives no request
    Then the git-source plugin "ghp" installed in the project scope runs revision 2 of its repository

  Scenario: Pending previews the revision a fetched git-source plugin now offers without a request
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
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
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | from  | to    |
      | gits             | project           | ghp@gits | ghp  | will update |         | project | 1.0.0 | 2.0.0 |
    Then the git host receives no request

  Scenario: Pending and apply move the components of a git-source plugin with no git request
    Given the git repository "ghp" holds these plugins:
      | name | version | path | manifest name |
      | ghp  | 1.0.0   |      | tools         |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the installation record of the plugin "ghp@gits" in the project scope lacks its "manifestName" member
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
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | from  | to    | component names from | component names to |
      | gits             | project           | ghp@gits | ghp  | will update |         | project | 1.0.0 | 1.0.0 | ghp                  | tools              |
    Then the git host receives no request
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade           |
      | severity       | warning                             |
      | needs reload   | true                                |
      | tally label    | Reconcile                           |
      | tally failures | 0                                   |
      | tally warnings | 1                                   |
      | summary        | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons | scope   | from  | to    | component names from | component names to | cause chain                                                                                               | cause truncated | leaks | rollback partial |
      | gits             | project           | ghp@gits | ghp  | updated |         | project | 1.0.0 | 1.0.0 | ghp                  | tools              | Update references to the old names. Check agent memory folders and disabled MCP servers before reloading. | false           |       |                  |
    Then the git host receives no request

  Scenario: Pending previews a git-source plugin whose catalog pins a commit it has not cloned without a request
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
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
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | from  | to               |
      | gits             | project           | ghp@gits | ghp  | will update |         | project | 1.0.0 | {ghp revision 2} |
    Then the git host receives no request

  Scenario: Apply that found the same version at a new pin lists it no more
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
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
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | from  | to               |
      | gits             | project           | ghp@gits | ghp  | will update |         | project | 1.0.0 | {ghp revision 2} |
    Then the git host receives no request
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
    Then the project scope holds these git clones:
      | clone  | origin                          | revision         |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 1} |
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
    Then the git host receives no request
    Then the git-source plugin "ghp" installed in the project scope runs revision 1 of its repository

  Scenario: Apply clones the new pinned commit of a git-source plugin it has not cached
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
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
      | marketplace name | marketplace scope | id       | name | status  | reasons | scope   | from  | to    | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | updated |         | project | 1.0.0 | 2.0.0 | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
    Then the project scope holds these git clones:
      | clone  | origin                          | revision         |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 2} |
    Then the git-source plugin "ghp" installed in the project scope runs revision 2 of its repository

  Scenario Outline: An unpinned git-source plugin fails <verb> as lock held while another process holds the state lock
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given another process holds the state lock of the project scope
    When the user runs "/claude:plugin <verb> ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | version | reasons   | scope   | cause chain                                                                                                                                                                                | cause truncated | leaks | rollback partial |
      | gits             | project           | ghp@gits | ghp  | failed | 1.0.0   | lock held | project | Another pi-claude-marketplace operation is in progress for project scope ({project dir}/.pi/pi-claude-marketplace/.state-lock). Retry after it completes., Lock file is already being held | false           |       |                  |
    Then the git host receives no request
    Then the git-source plugin "ghp" installed in the project scope runs revision 1 of its repository

    Examples:
      | verb      |
      | update    |
      | reinstall |

  Scenario Outline: An update fails as <reason> when the git host <refusal> and keeps the installed revision
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the git host <refusal> for the plugin "ghp"
    When the user runs "/claude:plugin update ghp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | reasons  | scope   | version | leaks | rollback partial | cause chain   | cause truncated | clone note | clone url                       |
      | gits             | project           | ghp@gits | ghp  | failed | <reason> | project | 1.0.0   |       |                  | <cause chain> | false           | via-https  | https://github.com/acme/ghp.git |
    Then the git host receives these requests:
      | method | path                                            | status   |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | <status> |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | <status> |
    Then the git-source plugin "ghp" installed in the project scope runs revision 1 of its repository

    Examples:
      | refusal                                              | reason                  | status  | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
      | answers 404                                          | source missing          | 404     | 404 on https://{git host}/acme/ghp.git, git ls-remote failed: repository-not-found, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git                                                                                                                                                                                                                                                                                                                                                                                           |
      | drops the connection                                 | network unreachable     | dropped | git ls-remote failed: network, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git                                                                                                                                                                                                                                                                                                                                                                                                                        |
      | answers 503                                          | network error           | 503     | 503 on https://{git host}/acme/ghp.git, git ls-remote failed: network, exit code 128, git printed: {git output}, fetched https://{git host}/acme/ghp.git                                                                                                                                                                                                                                                                                                                                                                     |
      | requires the user "alice" with the password "secret" | authentication required | 401     | git ls-remote failed: https-auth, exit code 128, HTTPS authentication with {git host} failed. Make sure that your git credential helper has a valid credential for {git host}, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds., git printed: {git output}, fetched https://{git host}/acme/ghp.git |

  Scenario: Updating an anthropic-plugin-directory plugin whose catalog now pins the commit it holds leaves it up to date
    Given the git repository "dirp" holds these plugins:
      | name | version | path |
      | dirp | 1.0.0   |      |
    Given the marketplace "anthropic-plugin-directory" is published by the anthropics organization
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | url         | dirp       | false  |
    Given the marketplace "anthropic-plugin-directory" is added to the project scope
    Given the user has run "/claude:plugin install dirp@anthropic-plugin-directory --scope project"
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | url         | dirp       | true   |
    When the user runs "/claude:plugin update dirp@anthropic-plugin-directory --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name           | marketplace scope | id                              | name | status  | reasons    | scope   | marketplace clone note | marketplace clone url                                        |
      | anthropic-plugin-directory | project           | dirp@anthropic-plugin-directory | dirp | skipped | up-to-date | project | via-https              | https://github.com/anthropics/anthropic-plugin-directory.git |
    Then the installation record of the project scope holds these plugins:
      | id                              | version | enabled |
      | dirp@anthropic-plugin-directory | 1.0.0   | true    |

  Scenario: Listing an anthropic-plugin-directory plugin whose catalog now pins the commit it holds shows it installed
    Given the git repository "dirp" holds these plugins:
      | name | version | path |
      | dirp | 1.0.0   |      |
    Given the marketplace "anthropic-plugin-directory" is published by the anthropics organization
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | url         | dirp       | false  |
    Given the marketplace "anthropic-plugin-directory" is added to the project scope
    Given the user has run "/claude:plugin install dirp@anthropic-plugin-directory --scope project"
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | url         | dirp       | true   |
    Given the user has run "/claude:plugin marketplace update anthropic-plugin-directory --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name           | marketplace scope | id                              | name | status    | reasons | scope   | version |
      | anthropic-plugin-directory | project           | dirp@anthropic-plugin-directory | dirp | installed |         | project | 1.0.0   |

  Scenario: Pending reports nothing for an anthropic-plugin-directory plugin whose catalog now pins the commit it holds
    Given the git repository "dirp" holds these plugins:
      | name | version | path |
      | dirp | 1.0.0   |      |
    Given the marketplace "anthropic-plugin-directory" is published by the anthropics organization
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | url         | dirp       | false  |
    Given the marketplace "anthropic-plugin-directory" is added to the project scope
    Given the user has run "/claude:plugin install dirp@anthropic-plugin-directory --scope project"
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | url         | dirp       | true   |
    Given the user has run "/claude:plugin marketplace update anthropic-plugin-directory --scope project"
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |

  Scenario: An update moves a plugin of the official directory at its listed commit
    Given the git repository "dirp" holds these plugins:
      | name | version | path | manifest name |
      | dirp | 1.0.0   |      | tools         |
    Given the marketplace "anthropic-plugin-directory" is published by the anthropics organization
    Given the marketplace "anthropic-plugin-directory" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | dirp | url         | dirp       | true   |
    Given the marketplace "anthropic-plugin-directory" is added to the project scope
    Given the user has run "/claude:plugin install dirp@anthropic-plugin-directory --scope project"
    Given the installation record of the plugin "dirp@anthropic-plugin-directory" in the project scope lacks its "manifestName" member
    When the user runs "/claude:plugin update dirp@anthropic-plugin-directory --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name           | marketplace scope | id                              | name | status  | reasons | scope   | from                    | to                      | component names from | component names to | cause chain                                                                                               | cause truncated | leaks | rollback partial |
      | anthropic-plugin-directory | project           | dirp@anthropic-plugin-directory | dirp | updated |         | project | 1.0.0-{dirp revision 1} | 1.0.0-{dirp revision 1} | dirp                 | tools              | Update references to the old names. Check agent memory folders and disabled MCP servers before reloading. | false           |       |                  |
    When the user reloads pi
    Then the session offers these skills:
      | command                 | description            |
      | /skill:tools-dirp-skill | A skill of dirp 1.0.0. |
