Feature: Plugin update

  Updating a plugin replaces the installed version with the one the marketplace offers now.
  The scenarios run the real extension in a headless Pi, read its JSON results,
  and use a local marketplace in place of a published one.
  A plugin whose manifest changes after installation also represents one
  that an earlier release installed under its entry name.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"

  Scenario: An update moves the components to a new plugin.json name at the same version
    Given the marketplace "fixtures" offers these plugins:
      | name       | version |
      | acme-tools | 1.0.0   |
      | demo       | 1.0.0   |
    Given the published plugin "acme-tools" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    Given the user has run "/claude:plugin install acme-tools@fixtures --scope project"
    Given the published plugin "acme-tools" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "kit", "version": "1.0.0" }
      """
    When the user runs "/claude:plugin update acme-tools@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id                  | name       | status  | reasons | scope   | from  | to    | component names from | component names to | cause chain                                                                                               | cause truncated | leaks | rollback partial |
      | fixtures         | project           | acme-tools@fixtures | acme-tools | updated |         | project | 1.0.0 | 1.0.0 | tools                | kit                | Update references to the old names. Check agent memory folders and disabled MCP servers before reloading. | false           |       |                  |
    When the user reloads pi
    Then the session offers these skills:
      | command                     | description                  |
      | /skill:demo-skill           | A skill of demo 1.0.0.       |
      | /skill:kit-acme-tools-skill | A skill of acme-tools 1.0.0. |
    When the user runs "/claude:plugin update acme-tools@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id                  | name       | status  | reasons    | scope   |
      | fixtures         | project           | acme-tools@fixtures | acme-tools | skipped | up-to-date | project |

  Scenario: An update moves a plugin that an earlier release installed under its entry name
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    | component names from | component names to | cause chain                                                                                               | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 1.0.0 | demo                 | tools              | Update references to the old names. Check agent memory folders and disabled MCP servers before reloading. | false           |       |                  |
    When the user reloads pi
    Then the session offers these skills:
      | command                 | description            |
      | /skill:tools-demo-skill | A skill of demo 1.0.0. |

  Scenario: A move onto the names of another plugin is refused and changes nothing
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | tools | 1.0.0   |
    Given the published plugin "tools" of the marketplace "fixtures" has the skill "deploy" described as "Deploys tools." with this body:
      """
      Deploy tools.
      """
    Given the user has run "/claude:plugin install tools@fixtures --scope project"
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "deploy" described as "Deploys demo." with this body:
      """
      Deploy demo.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope   | version | cause chain                                                                           | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable manifest | project | 1.0.0   | Cross-plugin name conflict:\n  - skill "tools-deploy" already owned by plugin "tools" | false           |       |                  |
    Then the files of the project scope are unchanged
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    | component names from | component names to |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.0.0 | demo                 | tools              |
    Then the session offers these skills:
      | command             | description             |
      | /skill:demo-skill   | A skill of demo 1.0.0.  |
      | /skill:tools-deploy | Deploys tools.          |
      | /skill:tools-skill  | A skill of tools 1.0.0. |

  Scenario: Updating a plugin reports the move from the installed version to the offered one
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 1.1.0 |

  Scenario: Updating a plugin keeps the files in its CLAUDE_PLUGIN_DATA directory
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "notes" described as "Reads the notes." with this body:
      """
      Read ${CLAUDE_PLUGIN_DATA}/notes.txt.
      """
    Given the data directory of "demo@fixtures" in the project scope holds the file "notes.txt" with the text "Kept by the user."
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 1.1.0 |
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text              |
      | notes.txt | Kept by the user. |

  Scenario: Update completes its flags
    When the user requests plugin completions for "update -"
    Then the plugin completion set for "update -" contains these suggestions:
      | label       | value                 | description                                                                                      |
      | --scope     | "update --scope "     | Scope: user or project                                                                           |
      | --map-model | "update --map-model " | Accepted, but has no effect: an agent runs on the model of its file                              |
      | --partial   | "update --partial "   | Install over collisions and unsupported components (not unavailable)                             |
      | --local     | "update --local "     | Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json) |

  Scenario: Updating to a version with a prompt hook on SessionStart names the hook type mismatch
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [
            { "hooks": [{ "type": "command", "command": "true" }, { "type": "prompt", "prompt": "Check the session." }] }
          ]
        }
      }
      """
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons            | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated | hook type mismatch | project | 1.0.0 | 1.1.0 |

  Scenario: Updating to a version with a PostModelSwitch matcher that matches no Claude Code model name names the hook matcher mismatch
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [{ "hooks": [{ "type": "command", "command": "true" }] }],
          "PostModelSwitch": [{ "matcher": "opus", "hooks": [{ "type": "command", "command": "true" }] }]
        }
      }
      """
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons               | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated | hook matcher mismatch | project | 1.0.0 | 1.1.0 |

  Scenario: Updating to a version that adds only a SubagentStop hook names the missing pi-subagents
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher |
      | guard | SubagentStop |         |
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons               | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated | requires pi-subagents | project | 1.0.0 | 1.1.0 |

  Scenario: Fetch and update classify an unknown network error alike
    Given the git repository "unknown" holds these plugins:
      | name    | version | path |
      | unknown | 1.0.0   |      |
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name    | source kind | repository | pinned |
      | unknown | url         | unknown    | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host sends an invalid response for the plugin "unknown"
    When the user runs "/claude:plugin fetch unknown@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name    | status | reasons       | cause chain                                                                | cause truncated | leaks | rollback partial | scope   |
      | gits             | project           | unknown@gits | unknown | failed | network error | git clone --depth failed: failed, exit code 128, git printed: {git output} | false           |       |                  | project |
    When the git host serves the plugin "unknown" again
    When the git host sends an invalid response for the marketplace "gits"
    When the user runs "/claude:plugin update unknown@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons       | cause chain                                                            | cause truncated | leaks | rollback partial | scope   |
      | gits             | project           | gits@gits | gits | failed | network error | git ls-remote failed: failed, exit code 128, git printed: {git output} | false           |       |                  | project |

  Scenario: An invalid cloned manifest does not suggest retrying
    Given the marketplace "broken" is published as a url source
    Given the marketplace "broken" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "broken" is added to the project scope
    Given the manifest of the marketplace "broken" is no longer valid json
    When the user runs "/claude:plugin marketplace update broken --scope project"
    Then the result has these fields:
      | kind         | cascade                         |
      | severity     | error                           |
      | needs reload | false                           |
      | summary      | Some operations have failed.    |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id     | name   | status | reasons     | cause chain                                                                                                                                                                                                                                                      | cause truncated | leaks | rollback partial | scope   |
      | broken           | project           | failed             | broken | broken | failed | unparseable | Failed to update marketplace "broken"., marketplace.json is not valid JSON: SyntaxError: Expected ',' or '}' after property value in JSON at position 57 (line 1 column 58), Expected ',' or '}' after property value in JSON at position 57 (line 1 column 58) | false           |       |                  | project |

  Scenario: A reload offers the skills of the updated version
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the user has run "/claude:plugin update demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.1.0. |

  Scenario: The plugin list shows the updated version
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the user has run "/claude:plugin update demo@fixtures --scope project"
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
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.1.0   |

  Scenario: Updating a plugin that is up to date skips it as up to date
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons    | scope   |
      | fixtures         | project           | demo@fixtures | demo | skipped | up-to-date | project |

  Scenario: Updating a plugin whose files changed under the same version skips it and keeps the installed files
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/demo-skill/SKILL.md" with this text:
      """
      ---
      name: demo-skill
      description: An edited skill of demo 1.0.0.
      ---

      Edited.
      """
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons    | scope   |
      | fixtures         | project           | demo@fixtures | demo | skipped | up-to-date | project |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Updating a plugin that is not installed fails as not installed and changes nothing
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    When the user runs "/claude:plugin update pp@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status | reasons       | scope   | leaks | rollback partial |
      | fixtures         | project           | pp@fixtures | pp   | failed | not installed | project |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Updating a plugin whose marketplace now names a missing source directory fails as source missing and keeps it installed
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/ghost", "version": "1.0.0" }]
      }
      """
    Given the user has run "/claude:plugin marketplace update fixtures --scope project"
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons        | scope   | version | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | source missing | project | 1.0.0   |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario Outline: An installed plugin whose plugin.json gets a wrong <field> keeps running, and update skips it with the cause
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      <plugin.json>
      """
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons               | scope   | version | cause chain | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | skipped | no longer installable | project | 1.0.0   | <cause>     | false           |       |                  |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |
    When the user runs "/claude:plugin info demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project] <no autoupdate>
        ● demo v1.0.0 (installed)
          skills: demo-skill
          note: <cause>
      """

    Examples:
      | field   | plugin.json                                         | cause                                          |
      | name    | { "name": "", "version": "1.1.0" }                  | refused plugin.json name: must not be empty    |
      | version | { "name": "demo", "version": 5 }                    | malformed plugin.json: version: must be string |
      | skills  | { "name": "demo", "version": "1.1.0", "skills": 5 } | malformed plugin.json: skills: Invalid input   |

  Scenario: An installed plugin whose plugin.json gets a syntax error is skipped by update as unparseable
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo",
      """
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons     | scope   | version | cause chain                   | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | skipped | unparseable | project | 1.0.0   | plugin.json is not valid JSON | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: Updating with --local a plugin only the base layer declares fails as plugin in base layer only
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user runs "/claude:plugin update demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                   | scope   | cause chain                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | plugin in base layer only | project | The plugin demo@fixtures is declared only in the base config (claude-plugins.json). Run the command again without --local. | false           |       |                  |
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.1.0 |
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Updating a plugin fails as an invalid manifest and changes nothing while the local config cannot be read (LAYER-04, CFG-03)
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given a config in scope project and layer local, with this text:
      """
      { not json
      """
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                                       | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid manifest | project | Config file "claude-plugins.local.json" failed schema validation. | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { not json
      """
    Then the project scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  Scenario: Updating a plugin with --local fails as an invalid manifest and changes nothing while the base config cannot be read (LAYER-04, CFG-03)
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install pp@fixtures --scope project --local"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.1.0   |
    Given a config in scope project and layer base, with this text:
      """
      { not json
      """
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin update pp@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status | reasons          | scope   | cause chain                                                 | cause truncated | leaks | rollback partial |
      | fixtures         | project           | pp@fixtures | pp   | failed | invalid manifest | project | Config file "claude-plugins.json" failed schema validation. | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id          |
      | pp@fixtures |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the project scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |
      | skill | pp-skill   |

  Scenario: Updating every plugin with --local updates only the plugins the local layer declares
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install pp@fixtures --scope project --local"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
      | pp   | 1.1.0   |
    When the user runs "/claude:plugin update --scope project --local"
    Then the result has these fields:
      | kind                | cascade       |
      | severity            | info          |
      | needs reload        | true          |
      | tally label         | Plugin update |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | updated       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | pp@fixtures | pp   | updated |         | project | 1.0.0 | 1.1.0 |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.1.0 |
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |
      | /skill:pp-skill   | A skill of pp 1.1.0.   |

  Scenario: Updating every plugin with --local also updates the dependencies the local plugins need
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
      | svc  | 1.0.0   | core         |
      | core | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin install svc@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.1.0   | lib          |
      | lib  | 1.1.0   |              |
      | svc  | 1.1.0   | core         |
      | core | 1.1.0   |              |
    When the user runs "/claude:plugin update --scope project --local"
    Then the result has these fields:
      | kind                | cascade       |
      | severity            | info          |
      | needs reload        | true          |
      | tally label         | Plugin update |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | updated       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons | scope   | from  | to    |
      | tools            | project           | lib@tools | lib  | updated |         | project | 1.0.0 | 1.1.0 |
      | tools            | project           | app@tools | app  | updated |         | project | 1.0.0 | 1.1.0 |

  Scenario: Updating every plugin with --local fails and updates nothing when the dependencies of a local plugin cannot be read
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install pp@fixtures --scope project --local"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
      | pp   | 1.1.0   |
    Given the manifest of the marketplace "tools" has become invalid
    When the user runs "/claude:plugin update --scope project --local"
    Then the result has these fields:
      | kind           | cascade                        |
      | severity       | error                          |
      | needs reload   | false                          |
      | summary        | A plugin operation has failed. |
      | tally label    | Plugin update                  |
      | tally failures | 1                              |
      | tally warnings | 0                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id                | name     | status | reasons    | scope   | cause chain                                                                    | cause truncated | leaks | rollback partial |
      | (update)         | project           | (update)@(update) | (update) | failed | unreadable | project | cannot read the dependencies of app@tools: its marketplace manifest is invalid | false           |       |                  |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons          | scope   | leaks | rollback partial | cause chain                                                                    | cause truncated |
      | tools            | project           | lib@tools | lib  | failed | invalid manifest | project |       |                  | cannot read the dependencies of lib@tools: its marketplace manifest is invalid | false           |
    Then the session offers these skills:
      | command           | description            |
      | /skill:app-skill  | A skill of app 1.0.0.  |
      | /skill:demo-skill | A skill of demo 1.0.0. |
      | /skill:lib-skill  | A skill of lib 1.0.0.  |
      | /skill:pp-skill   | A skill of pp 1.0.0.   |

  Scenario: Updating every plugin updates the plugins of both layers and declares none of their dependencies
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install pp@fixtures --scope project --local"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
      | pp   | 1.1.0   |
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.1.0   | lib          |
      | lib  | 1.1.0   |              |
    When the user runs "/claude:plugin update --scope project"
    Then the result has these fields:
      | kind                | cascade       |
      | severity            | info          |
      | needs reload        | true          |
      | tally label         | Plugin update |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 4             |
      | tally success verb  | updated       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 1.1.0 |
      | fixtures         | project           | pp@fixtures   | pp   | updated |         | project | 1.0.0 | 1.1.0 |
      | tools            | project           | lib@tools     | lib  | updated |         | project | 1.0.0 | 1.1.0 |
      | tools            | project           | app@tools     | app  | updated |         | project | 1.0.0 | 1.1.0 |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
      | app@tools     |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id          |
      | pp@fixtures |

  Scenario: Updating the plugins of one marketplace updates each outdated plugin of that marketplace only
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install pp@fixtures --scope project"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
      | pp   | 1.1.0   |
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.1.0   |
    When the user runs "/claude:plugin update @fixtures --scope project"
    Then the result has these fields:
      | kind                | cascade       |
      | severity            | info          |
      | needs reload        | true          |
      | tally label         | Plugin update |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | updated       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 1.1.0 |
      | fixtures         | project           | pp@fixtures   | pp   | updated |         | project | 1.0.0 | 1.1.0 |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | app@tools     | 1.0.0   | true    |
      | demo@fixtures | 1.1.0   | true    |
      | pp@fixtures   | 1.1.0   | true    |

  Scenario: Updating a dependency within the version range its dependent declares updates it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.1.0   |              |
    When the user runs "/claude:plugin update lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons                 | scope   | from  | to    | cause chain                                                            | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | updated | dependency current copy | project | 1.0.0 | 1.1.0 | constrained to the combined range (^1.0.0) -- required by "app@tools" | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | app@tools     | 1.0.0   | true    |
      | demo@fixtures | 1.0.0   | true    |
      | lib@tools     | 1.1.0   | true    |

  Scenario: Updating a dependency past the version range its dependent declares holds the update and changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 2.0.0   |              |
    When the user runs "/claude:plugin update lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons              | scope   | version | cause chain                                                                                              | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | skipped | dependents constrain | project | 1.0.0   | version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@tools" | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | app@tools     | 1.0.0   | true    |
      | demo@fixtures | 1.0.0   | true    |
      | lib@tools     | 1.0.0   | true    |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | summary                             | tally label       | tally failures | tally warnings |
      | cascade | warning  | false        | A plugin operation needs attention. | Reconcile pending | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons              | scope   | version | cause chain                                                                                    | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | skipped | dependents constrain | project | 1.0.0   | version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@tools" | false           |       |                  |
    Then the session offers these skills:
      | command           | description            |
      | /skill:app-skill  | A skill of app 1.0.0.  |
      | /skill:demo-skill | A skill of demo 1.0.0. |
      | /skill:lib-skill  | A skill of lib 1.0.0.  |

  Scenario: Updating a dependency past its dependent's version range to a very long version shows the version cut to 64 characters
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version                                                                      | dependencies |
      | app  | 1.0.0                                                                        | lib@^1.0.0   |
      | lib  | 2.0.0-zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz |              |
    When the user runs "/claude:plugin update lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons              | scope   | version | cause chain                                                                                                                                                | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | skipped | dependents constrain | project | 1.0.0   | version 2.0.0-zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz… falls outside what the combined range admits (^1.0.0) -- required by "app@tools" | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | app@tools     | 1.0.0   | true    |
      | demo@fixtures | 1.0.0   | true    |
      | lib@tools     | 1.0.0   | true    |

  Scenario: Updating a plugin whose new version is only partially available is held without --partial and keeps the installed version
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status               | reasons               | hint           | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-upgradable | unsupported component | partial-update | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | summary                             | tally label       | tally failures | tally warnings |
      | cascade | warning  | false        | A plugin operation needs attention. | Reconcile pending | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status               | reasons               | hint                   | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-upgradable | unsupported component | catalog-partial-update | project | 1.0.0   |
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Updating with --partial a plugin whose new version is only partially available installs the parts Pi supports
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    When the user runs "/claude:plugin update demo@fixtures --scope project --partial"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons               | scope   | from  | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported component | project | 1.0.0 | 1.1.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.1.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.1.0. |

  Scenario: Info on a plugin updated with --partial shows it partially installed with an unsupported component
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    Given the user has run "/claude:plugin update demo@fixtures --scope project --partial"
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info           |
      | severity                       | info                  |
      | needs reload                   | false                 |
      | marketplace name               | fixtures              |
      | marketplace scope              | project               |
      | marketplace details autoupdate | false                 |
      | plugin id                      | demo@fixtures         |
      | plugin name                    | demo                  |
      | plugin status                  | partially-installed   |
      | plugin reasons                 | unsupported component |
      | plugin scope                   | project               |
      | plugin version                 | 1.1.0                 |
      | plugin components resolved     | true                  |
      | plugin components skills       | demo-skill            |

  Scenario: The plugin list shows a plugin updated with --partial as partially installed
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    Given the user has run "/claude:plugin update demo@fixtures --scope project --partial"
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
      | marketplace name | marketplace scope | id            | name | status              | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported component | project | 1.1.0   |

  Scenario: Updating a dependency within the version range of a plugin its marketplace no longer lists updates it and names that range
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.1.0   |              |
    When the user runs "/claude:plugin update lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons                 | scope   | from  | to    | cause chain                                                            | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | updated | dependency current copy | project | 1.0.0 | 1.1.0 | constrained to the combined range (^1.0.0) -- required by "app@tools" | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | app@tools     | 1.0.0   | true    |
      | demo@fixtures | 1.0.0   | true    |
      | lib@tools     | 1.1.0   | true    |

  Scenario: Updating a dependency past the version range of a plugin its marketplace no longer lists holds the update and changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 2.0.0   |              |
    When the user runs "/claude:plugin update lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons              | scope   | version | cause chain                                                                                    | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | skipped | dependents constrain | project | 1.0.0   | version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@tools" | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | app@tools     | 1.0.0   | true    |
      | demo@fixtures | 1.0.0   | true    |
      | lib@tools     | 1.0.0   | true    |

  Scenario: Updating a plugin while a plugin its marketplace no longer lists has lost its files fails as unreadable and changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.1.0   |              |
    Given the marketplace "tools" no longer holds the files of the plugin "app"
    When the user runs "/claude:plugin update lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons    | scope   | version | cause chain                                                                                                       | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | failed | unreadable | project | 1.0.0   | cannot read the dependencies of app@tools: not declared by its marketplace, and its installed copy cannot be read | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | app@tools     | 1.0.0   | true    |
      | demo@fixtures | 1.0.0   | true    |
      | lib@tools     | 1.0.0   | true    |

  @mcp
  Scenario: A bridge failure after an update starts replacing files reports the reinstall remedy
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" declares the mcp server "demo-server"
    Given the project scope directory that holds mcp-adapter.json is read-only
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the failed update names these repairs:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | from  | version | repair                                                                                                      | cause truncated | leaks | rollback phases |
      | fixtures         | project           | demo@fixtures | demo | failed | rollback partial | project | 1.0.0 | 1.1.0   | Plugin "demo" failed during physical replace. Run /claude:plugin reinstall demo@fixtures --keep-data to repair it. | false           |       | mcp             |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: An update failure after dependency settlement preserves dependency warnings
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.1.0   | lib@^2.0.0   |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has a second skill whose name collides with its first
    Given the published plugin "lib" of the marketplace "tools" has an agent "helper" that sets a color
    Given the published plugin "app" of the marketplace "tools" adds the skill "extra" over a file in the project scope
    When the user runs "/claude:plugin update app@tools --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | summary                        | header                                                                                  | lines                                                                    |
      | cascade    | error    | false        | A plugin operation has failed. |                                                                                         |                                                                          |
      | diagnostic | warning  | false        |                                | Plugin "lib" [project] updated; 1 declared component has a note; 1 staging warning. | skill source "skill" in "[redacted path], [helper] dropped fields: color |
    Then the failed update names these repairs:
      | marketplace name | marketplace scope | id        | name | status | reasons          | scope   | from  | version | repair                                                                                              | cause truncated | leaks | rollback phases |
      | tools            | project           | app@tools | app  | failed | rollback partial | project | 1.0.0 | 1.1.0   | Plugin "app" failed during physical replace. Run /claude:plugin reinstall app@tools --keep-data to repair it. | false           |       | skills          |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | app@tools     | 1.0.0   | true    |
      | demo@fixtures | 1.0.0   | true    |
      | lib@tools     | 2.0.0   | true    |

  Scenario: The plugin list names the missing pi-subagents for a forking command that an update left live when its skills failed
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "audit" with this command file:
      """
      ---
      description: Audits a change.
      context: fork
      ---

      Audit the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" adds the skill "extra" over a file in the project scope
    Given the user has run "/claude:plugin update demo@fixtures --scope project", which failed
    # An upgradable row names no companion, so the marketplace goes back to
    # the installed version and the row reads installed.
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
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
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-subagents | project | 1.0.0   |
    # demo-extra is the user's file, which the update left in place.
    Then the project scope stages these skills and prompts:
      | kind   | name          |
      | skill  | demo-extra    |
      | skill  | demo-skill    |
      | prompt | demo:audit.md |

  Scenario: Info on the plugin names the missing pi-subagents for a forking command that an update left live when its skills failed
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "audit" with this command file:
      """
      ---
      description: Audits a change.
      context: fork
      ---

      Audit the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" adds the skill "extra" over a file in the project scope
    Given the user has run "/claude:plugin update demo@fixtures --scope project", which failed
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                   |
      | severity                       | info                                          |
      | needs reload                   | false                                         |
      | marketplace name               | fixtures                                      |
      | marketplace scope              | project                                       |
      | marketplace details autoupdate | false                                         |
      | plugin id                      | demo@fixtures                                 |
      | plugin name                    | demo                                          |
      | plugin status                  | installed                                     |
      | plugin reasons                 |                                               |
      | plugin requires                | [{"companion":"pi-subagents","missing":true}] |
      | plugin scope                   | project                                       |
      | plugin version                 | 1.0.0                                         |
      | plugin components resolved     | true                                          |
      | plugin components skills       | demo-skill                                    |
      | plugin components commands     | demo:audit                                    |
    # demo-extra is the user's file, which the update left in place.
    Then the project scope stages these skills and prompts:
      | kind   | name          |
      | skill  | demo-extra    |
      | skill  | demo-skill    |
      | prompt | demo:audit.md |

  Scenario: An update that takes the name of another plugin names the one whose hooks stop
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Bash    |
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project"
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
    Given the published plugin "audit" of the marketplace "shared" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | watch | PreToolUse | Bash    |
    Given the marketplace "shared" is added to the user scope
    Given the user has run "/claude:plugin install audit@shared --scope user", which did not fail
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.1.0   |
    Given the published plugin "audit" of the marketplace "shared" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"demo","version":"1.1.0"}
      """
    Given the published plugin "audit" of the marketplace "shared" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | watch | PreToolUse | Bash    |
    When the user runs "/claude:plugin update audit@shared --scope user"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name  | status  | reasons | scope | from  | to    | component names from | component names to | cause chain                                                                                                                                                                                                                                     | cause truncated | leaks | rollback partial |
      | shared           | user              | audit@shared | audit | updated |         | user  | 1.0.0 | 1.1.0 | audit                | demo               | Update references to the old names. Check agent memory folders and disabled MCP servers before reloading., the hooks of demo@fixtures [project] no longer run: "demo" is also the name of this plugin, and one plugin per name runs its hooks | false           |       |                  |
