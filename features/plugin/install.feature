Feature: Plugin install

  Installing a plugin from an added marketplace materializes it in the chosen scope.
  The scenarios run the real extension in a headless Pi, read its JSON results,
  and use a local marketplace in place of a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope

  Scenario: Installing a plugin reports it installed in the chosen scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Install completes its flags
    When the user requests plugin completions for "install -"
    Then the plugin completion set for "install -" contains these suggestions:
      | label       | value                  | description                                                                                      |
      | --scope     | "install --scope "     | Scope: user or project                                                                           |
      | --map-model | "install --map-model " | Accepted, but has no effect: an agent runs on the model of its file                              |
      | --partial   | "install --partial "   | Install over collisions and unsupported components (not unavailable)                             |
      | --local     | "install --local "     | Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json) |
      | --marketplace | "install --marketplace " | Add a marketplace source and install from it |
      | --config    | "install --config "    | Set an option of the plugin, KEY=VALUE                                                           |

  Scenario: An install records the options a plugin declares (D-PG10-23)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "retries": { "type": "number", "title": "Retries", "description": "The retries.", "default": 3 }
        }
      }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind                   | cascade                                                                                   |
      | severity               | info                                                                                      |
      | needs reload           | true                                                                                      |
      | unset options count    | 2                                                                                         |
      | unset options required | 0                                                                                         |
      | advisories             | 2 userConfig options not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these options of "demo@fixtures":
      | option  | type   | title   | description  | default |
      | mode    | string | Mode    | The mode.    | fast    |
      | retries | number | Retries | The retries. | 3       |

  Scenario: A plugin with only a yarn lockfile stays installed with the recorded note
    Given the published plugin "demo" of the marketplace "fixtures" ships a package.json and the lockfile "yarn.lock"
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                                                                                        |
      | cascade    | info     | true         |                                                                     |                                                                                                                              |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | The packages it lists were not installed, because it uses a yarn or pnpm lockfile, which plugin installs do not support.      |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the plugin "demo" installed in the project scope has no npm packages

  Scenario: A plugin with only a pnpm lockfile stays installed with the recorded note
    Given the published plugin "demo" of the marketplace "fixtures" ships a package.json and the lockfile "pnpm-lock.yaml"
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                                                                                        |
      | cascade    | info     | true         |                                                                     |                                                                                                                              |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | The packages it lists were not installed, because it uses a yarn or pnpm lockfile, which plugin installs do not support.      |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the plugin "demo" installed in the project scope has no npm packages

  Scenario: A dependency keeps its package note under its own install diagnostic
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" ships a package.json and the lockfile "yarn.lock"
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                             | lines                                                                                                                        |
      | cascade    | info     | true         |                                                                    |                                                                                                                              |
      | diagnostic | warning  | false        | Plugin "lib" [project] installed; 1 declared component has a note. | The packages it lists were not installed, because it uses a yarn or pnpm lockfile, which plugin installs do not support.      |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons | scope   | version |
      | tools            | project           | app@tools | app       | installed |         | project | 1.0.0   |
      | tools            | project           | lib@tools | lib@tools | installed |         | project | 1.0.0   |
    Then the plugin "lib" installed in the project scope has no npm packages

  Scenario: An install failure redacts its root path
    Given the published plugin "demo" of the marketplace "fixtures" has an unreadable skill file
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons | scope   | version | cause chain                        | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed |         | project | 1.0.0   | {unreadable skill file copy error} | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the project scope has no installed plugins

  Scenario: A reload offers the skills of the installed plugin
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: A session in another project offers the skills of a plugin installed into the user scope and none of a project-scope plugin
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install pp@fixtures --scope project"
    When the user starts a new pi session in another project
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: The plugin list shows the installed plugin
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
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
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Installing a plugin the marketplace does not offer fails as not in manifest
    When the user runs "/claude:plugin install missing@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id               | name    | status | reasons         | scope   | cause chain                                           | cause truncated | leaks | rollback partial |
      | fixtures         | project           | missing@fixtures | missing | failed | not in manifest | project | Plugin "missing" not found in marketplace "fixtures". | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the project scope has no installed plugins

  Scenario: Installing a plugin whose name breaks the plugin id rule fails as an invalid manifest
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | _x   | 1.0.0   |
    When the user runs "/claude:plugin install _x@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status | reasons          | scope   | cause chain                                                                                                                                                                                                                                                                                            | cause truncated | leaks | rollback partial |
      | fixtures         | project           | _x@fixtures | _x   | failed | invalid manifest | project | Plugin "_x@fixtures" cannot be installed, because its id is invalid: Each part of a plugin id (plugin@marketplace) may use only the letters a-z and A-Z, digits, ".", "_" and "-", and must start with a letter or digit. Here the plugin's name does not; the marketplace's maintainer can rename it. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the project scope has no installed plugins

  Scenario: Installing a plugin whose name holds a zero-width space shows the name escaped in its failed row
    Given the marketplace "fixtures" offers these plugins:
      | name       | version |
      | zero​width | 1.0.0   |
    When the user runs "/claude:plugin install zero​width@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id                       | name            | status | reasons          | scope   | cause chain                                                                                                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | project           | zero\u200bwidth@fixtures | zero\u200bwidth | failed | invalid manifest | project | Plugin "zero\u200bwidth@fixtures" cannot be installed, because its id is invalid: Each part of a plugin id (plugin@marketplace) may use only the letters a-z and A-Z, digits, ".", "_" and "-", and must start with a letter or digit. Here the plugin's name does not; the marketplace's maintainer can rename it. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the project scope has no installed plugins

  Scenario: Installing a plugin whose name breaks the plugin id rule and that the marketplace does not offer fails as not in manifest
    When the user runs "/claude:plugin install _x@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status | reasons         | scope   | cause chain                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | _x@fixtures | _x   | failed | not in manifest | project | Plugin "_x" not found in marketplace "fixtures". | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the project scope has no installed plugins

  Scenario: Installing a path-source plugin records the version its plugin.json declares over its entry's
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "0.9.0" }]
      }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario Outline: A source of one bare word installs from the folder that pluginRoot names
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "metadata": { "pluginRoot": "<plugin root>" },
        "plugins": [{ "name": "demo", "source": "demo", "version": "1.0.0" }]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install demo@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version |
      | tools            | project           | demo@tools | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

    Examples:
      | plugin root |
      | plugins     |
      | ./plugins   |
      | ./plugins/  |

  Scenario: The components of a plugin carry the name of its plugin.json
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews the draft." with this body:
      """
      Review the draft.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" described as "Deploys the build." with this body:
      """
      Deploy the build.
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind   | name             |
      | skill  | tools-demo-skill |
      | skill  | tools-review     |
      | prompt | tools:deploy.md  |
    When the user reloads pi
    Then the session offers these skills:
      | command                 | description            |
      | /skill:tools-demo-skill | A skill of demo 1.0.0. |
      | /skill:tools-review     | Reviews the draft.     |

  Scenario: Installing a second plugin whose plugin.json has the same name fails while both have a component of one name
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" described as "Deploys the build." with this body:
      """
      Deploy the build.
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name  | version |
      | other | 1.0.0   |
    Given the published plugin "other" of the marketplace "more" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    Given the published plugin "other" of the marketplace "more" has the slash command "deploy" described as "Deploys the build." with this body:
      """
      Deploy the build.
      """
    Given the marketplace "more" is added to the project scope
    When the user runs "/claude:plugin install other@more --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name  | status | reasons | scope   | cause chain                                                                        | cause truncated | leaks | rollback partial |
      | more             | project           | other@more | other | failed |         | project | Cross-plugin name conflict:\n  - command "tools:deploy" already owned by plugin "demo" | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario Outline: A plugin whose plugin.json name <rule> is refused
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      <plugin.json>
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons          | cause chain                        | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | invalid manifest | refused plugin.json name: <broken> | false           |       |                  |
    Then the project scope has no installed plugins

    Examples:
      | rule                        | plugin.json                | broken                                                                           |
      | is missing                  | { "version": "1.0.0" }     | must not be missing                                                              |
      | is no text                  | { "name": 5 }              | must be string                                                                   |
      | is empty                    | { "name": "" }             | must not be empty                                                                |
      | holds a space               | { "name": "lint tools" }   | must not contain a space, a control character, or a direction character (U+0020) |
      | holds a control character   | { "name": "lint\u0085" }   | must not contain a space, a control character, or a direction character (U+0085) |
      | holds a direction character | { "name": "lint\u202e" }   | must not contain a space, a control character, or a direction character (U+202E) |
      | is a dot                    | { "name": "." }            | must not be "." or ".."                                                          |
      | is two dots                 | { "name": ".." }           | must not be "." or ".."                                                          |
      | holds a slash               | { "name": "acme/lint" }    | must not contain a slash or a backslash                                          |
      | holds a backslash           | { "name": "acme\\\\lint" } | must not contain a slash or a backslash                                          |

  Scenario Outline: A plugin whose plugin.json has a wrong <field> is refused, and the cause names the field
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", <wrong value> }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons          | cause chain                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | invalid manifest | malformed plugin.json: <fault> | false           |       |                  |
    Then the project scope has no installed plugins

    Examples:
      | field              | wrong value                     | fault                              |
      | version            | "version": 5                    | version: must be string            |
      | settings           | "settings": "dark"              | settings: must be object           |
      | skills             | "skills": 5                     | skills: Invalid input              |
      | experimental theme | "experimental": { "themes": 5 } | experimental.themes: Invalid input |

  Scenario: A plugin whose plugin.json has wrong display fields installs as if they were absent
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "displayName": 5,
        "description": 5,
        "author": "Ada",
        "homepage": "example.com",
        "keywords": "lint",
        "optionalDependencies": 5
      }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures --scope project"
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

  Scenario: Installing a path-source plugin whose directory is missing names it unavailable as source missing
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "ghost", "source": "./plugins/ghost", "version": "1.0.0" }]
      }
      """
    When the user runs "/claude:plugin install ghost@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status      | reasons        |
      | fixtures         | project           | ghost@fixtures | ghost | unavailable | source missing |
    Then the project scope has no installed plugins

  Scenario: Installing a plugin that is already installed fails as already installed
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons           | scope   | cause chain                                                   | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | already installed | project | Plugin "demo" is already installed in marketplace "fixtures". | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Installing a plugin into the base layer from a marketplace added with --local fails as marketplace in local layer only
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    When the user runs "/claude:plugin install pp@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status | reasons                         | scope   | cause chain                                                                                                                 | cause truncated | leaks | rollback partial |
      | tools            | project           | pp@tools | pp   | failed | marketplace in local layer only | project | The marketplace tools is declared only in the local config (claude-plugins.local.json). Run the command again with --local. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the "claude-plugins.local.json" file of the project scope declares no plugins
    Then the project scope has no installed plugins

  Scenario: Installing a plugin fails as an invalid manifest and changes nothing while the local config cannot be read (LAYER-04, CFG-03)
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope project and layer local, with this text:
      """
      { not json
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin install pp@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status | reasons          | scope   | cause chain                                                       | cause truncated | leaks | rollback partial |
      | fixtures         | project           | pp@fixtures | pp   | failed | invalid manifest | project | Config file "claude-plugins.local.json" failed schema validation. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { not json
      """
    Then the project scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  Scenario: Installing a plugin with --local fails as an invalid manifest and changes nothing while the base config cannot be read (LAYER-04, CFG-03)
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    Given a config in scope project and layer base, with this text:
      """
      { not json
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin install pp@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status | reasons          | scope   | cause chain                                                 | cause truncated | leaks | rollback partial |
      | fixtures         | project           | pp@fixtures | pp   | failed | invalid manifest | project | Config file "claude-plugins.json" failed schema validation. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the project scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  Scenario: Installing with --local from a marketplace only the base layer declares also declares the marketplace in the local layer
    When the user runs "/claude:plugin install demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.json" file of the project scope declares no plugins

  Scenario: A plugin installed with --local from a marketplace the base layer declares stays installed after the user removes the marketplace from the base layer
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    Given the user has run "/claude:plugin marketplace remove fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Installing with --local a plugin the base layer declares and the scope has not installed installs it
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    When the user runs "/claude:plugin install demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Installing with --local a plugin the base layer declares adds the local declaration and installs nothing
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin install demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | skipped | already installed in base layer | project | 1.0.0   |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Installing without --local a plugin installed with --local adds the declaration in the base layer and installs nothing
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                          | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | skipped | already installed in local layer | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Installing with no --scope records the plugin in the user scope only
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the project scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.json" file of the project scope declares no plugins

  Scenario: Installing with --scope user records the plugin in the user scope only
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the project scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.json" file of the project scope declares no plugins

  Scenario: The project-scope plugin list offers the plugin as available once the user scope installs it with no --scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures"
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
      | marketplace name | marketplace scope | id            | name | status    | reasons | version |
      | fixtures         | project           | demo@fixtures | demo | available |         | 1.0.0   |

  Scenario: The project-scope plugin list offers the plugin as available once the user scope installs it with --scope user
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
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
      | marketplace name | marketplace scope | id            | name | status    | reasons | version |
      | fixtures         | project           | demo@fixtures | demo | available |         | 1.0.0   |

  Scenario: A session in another project offers the skills of a plugin installed with no --scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures"
    When the user starts a new pi session in another project
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Installing a plugin whose manifest links outside its marketplace refuses it and installs nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.2.0   |              |
    Given the published plugin "app" of the marketplace "tools" links its manifest to a file outside the marketplace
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

  Scenario: Installing a plugin from a git marketplace whose manifest links outside the marketplace refuses it and installs nothing
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" links its manifest to a file outside the marketplace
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
    Then the file outside the marketplace that the published plugin "app" of the marketplace "tools" links its manifest to holds this text:
      """
      {"name":"app","version":"1.0.0"}
      """

  Scenario: Installing a plugin whose plugin.json sets defaultEnabled to false reports it disabled
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "defaultEnabled": false }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status   | reasons           | scope   | version | hint   |
      | fixtures         | project           | demo@fixtures | demo | disabled | installs disabled | project | 1.0.0   | enable |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | false   |
    When the user reloads pi
    Then the session offers no skills

  Scenario: Installing a plugin whose marketplace entry sets defaultEnabled to true enables it although its plugin.json sets it to false
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "defaultEnabled": false }
      """
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "defaultEnabled": true }]
      }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: Installing a second plugin with the same plugin.json name says that its hooks do not run
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Bash    |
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
    When the user runs "/claude:plugin install audit@shared --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name  | status    | reasons | scope   | version | cause chain                                                                                                      | cause truncated | leaks | rollback partial |
      | shared           | project           | audit@shared | audit | installed |         | project | 1.0.0   | the hooks do not run: "demo" is also the name of demo@fixtures [project], and one plugin per name runs its hooks | false           |       |                  |
