Feature: Skill options

  A skill's content shows a plugin option with the value that the user saved,
  or else as the plugin's manifest declares it. A scripted model stands in
  for a real one, and a local marketplace for a published one.

  Scenario Outline: A typed skill shows a plugin option by what the manifest declares for it (PG-CORE-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "default": "abc123", "sensitive": true },
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Option <reference>.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                      |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nOption <text sent>.\n</skill> |

    Examples:
      | reference            | text sent                                                 |
      | ${user_config.mode}  | fast                                                      |
      | ${user_config.token} | [sensitive option 'token' not available in skill content] |
      | ${user_config.note}  | ${user_config.note}                                       |

  Scenario: A skill of a plugin with no options keeps an option reference as written (D-PG10-21)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Option ${user_config.mode}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                              |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nOption ${user_config.mode}.\n</skill> |

  Scenario: A skill shows a changed option default after a reinstall (D-PG10-15, D-PO2-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Option ${user_config.mode}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "slow" }
        }
      }
      """
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                               |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nOption slow.\n</skill> |

  Scenario: Reinstall names the skill whose name shares a YAML node with other keys and keeps the installed one (D-RG17-15)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "files" with this skill file:
      """
      ---
      name: files
      description: Reads files.
      ---

      Read the files.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "files" with this skill file:
      """
      ---
      {name: files, description: Reads files., disable-model-invocation: true}
      ---

      Read the files.
      """
    When the user runs "/claude:plugin reinstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope   | cause chain                                                                                                                                                            | cause truncated | leaks | rollback partial | version |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | The frontmatter of the skill "files" holds "name" on line 2 in one node with other keys (name, description, disable-model-invocation); write each key on its own line. | false           |       |                  | 1.0.0   |

  Scenario: Update names the skill whose name shares a YAML node with other keys and keeps the installed one (D-RG17-15)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "files" with this skill file:
      """
      ---
      name: files
      description: Reads files.
      ---

      Read the files.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "files" with this skill file:
      """
      ---
      {name: files, description: Reads files., disable-model-invocation: true}
      ---

      Read the files.
      """
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope   | from  | version | cause chain                                                                                                                                                            | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | 1.0.0 | 1.1.0   | The frontmatter of the skill "files" holds "name" on line 2 in one node with other keys (name, description, disable-model-invocation); write each key on its own line. | false           |       |                  |

  Scenario: A typed skill gets a saved value letter for letter, and no command in it runs (D-PO2-02)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options now"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                                  |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nNote: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`\n\nARGUMENTS: now\n</skill> |
    Then the project has no file "option-ran"

  Scenario: A command that the author writes in a skill gets the value as it is (D-PO2-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "words": { "type": "string", "title": "Words", "description": "The words.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Words: !`printf '%s;' ${user_config.words}`
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "words": "~ one two" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                         |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nWords: {home};one;two;\n</skill> |

  Scenario: A skill does not start when a value would put a command into the author's command (D-PO2-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "dir": { "type": "string", "title": "Folder", "description": "The folder.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Files: !`ls ${user_config.dir}`
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "dir": "$(touch option-ran)" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/skill:demo-options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                   |
      | severity     | error                                                                                                         |
      | needs reload | false                                                                                                         |
      | message      | Plugin option "dir" can't go into a shell command, because its value holds "$(", a backtick, or a line break. |
      | usage        |                                                                                                               |
    Then the project has no file "option-ran"

  Scenario: A skill that names an option whose saved value does not fit does not start (D-PO2-07)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Count: ${user_config.count}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 9 } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid options | project | count: It takes a number between 1 and 5., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user runs "/skill:demo-options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                                                                          |
      | severity     | error                                                                                                                                                                                |
      | needs reload | false                                                                                                                                                                                |
      | message      | Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | usage        |                                                                                                                                                                                      |

  Scenario: A failing command that holds a value shows the command as the author wrote it (D-PO2-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "word": { "type": "string", "title": "Word", "description": "A word.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Check: !`printf ${user_config.word}; exit 3`
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "word": "blue" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/skill:demo-options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                                               |
      | severity     | error                                                                                                                                                     |
      | needs reload | false                                                                                                                                                     |
      | message      | Shell command failed for pattern "!`printf ${user_config.word}; exit 3`": its output is not shown, because the command holds the value of a plugin option |
      | usage        |                                                                                                                                                           |

  Scenario: A typed skill keeps the value of the last load until the next reload (D-PO2-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Team: ${user_config.team}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "team": "core" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
      | Noted. |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                             |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nTeam: core\n</skill> |
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    When the user prompts "/skill:demo-options again"
    Then the model receives these calls:
      | call | role      | text                                                                                                                                                                                                                                                                 |
      | 2    | user      | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nTeam: core\n</skill>                     |
      | 2    | assistant | Noted.                                                                                                                                                                                                                                                               |
      | 2    | user      | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nTeam: core\n\nARGUMENTS: again\n</skill> |
    When the user reloads pi
    When the user prompts "/skill:demo-options at last"
    Then the model receives these calls:
      | call | role      | text                                                                                                                                                                                                                                                                   |
      | 3    | user      | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nTeam: core\n</skill>                       |
      | 3    | assistant | Noted.                                                                                                                                                                                                                                                                 |
      | 3    | user      | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nTeam: core\n\nARGUMENTS: again\n</skill>   |
      | 3    | assistant | Noted.                                                                                                                                                                                                                                                                 |
      | 3    | user      | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nTeam: blue\n\nARGUMENTS: at last\n</skill> |

  Scenario: A skill of a plugin that was reinstalled in this session gets the value of that moment (D-PO2-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Team: ${user_config.team}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "team": "core" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    Given the user has run "/claude:plugin configure demo@fixtures team=blue", which did not fail
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project", which did not fail
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                             |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nTeam: blue\n</skill> |

  Scenario: A file that a saved value mentions is attached, and the value stays as text (D-PO2-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Follow ${user_config.note}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "notes.md" with this text:
      """
      Check the spelling.
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "none" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin configure demo@fixtures note=@{home}/marketplaces/fixtures/plugins/demo/notes.md", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                                                                                                               |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nFollow @{home}/marketplaces/fixtures/plugins/demo/notes.md\n\n<file name="{home}/marketplaces/fixtures/plugins/demo/notes.md">\nCheck the spelling.\n</file>\n</skill> |

  Scenario: A skill that a subagent of pi's own process reads shows the saved value (D-PO2-01)
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "note" with this skill file:
      """
      ---
      name: note
      description: Reports an option.
      ---

      Note: ${user_config.note}
      Project: ${CLAUDE_PROJECT_DIR}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply             | tool     | arguments                                                                        |
      |                   | subagent | {"agent":"demo:reviewer","task":"Read the skill.","async":false}                 |
      |                   | read     | {"path":"{agent dir}/pi-claude-marketplace/resources/skills/demo-note/SKILL.md"} |
      | The note is long. |          |                                                                                  |
      | Noted.            |          |                                                                                  |
    When the user prompts "Have the skill read."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                                   |
      | user        | task Read the skill.                                                                                                                                                                                                                                                                                                                                   |
      | assistant   | tool call read {"path":"{agent dir}/pi-claude-marketplace/resources/skills/demo-note/SKILL.md"}                                                                                                                                                                                                                                                        |
      | tool result | read returned: ---\nname: demo-note\ndescription: Reports an option.\npi-claude-marketplace: {"names":["demo:note","note"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{agent dir}/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nNote: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`\nProject: {project dir} |
    Then the project has no file "option-ran"

  Scenario: A skill that an earlier release staged follows the saved value after one reinstall (D-PO2-08)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      The skill works for ${user_config.team}.
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "team": "blue" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the staged skill "demo-options" of the user scope holds "core" in place of "${user_config.team}", as an earlier release wrote it
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                |
      | 1    | user | <skill name="demo-options" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works for core.\n</skill> |
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user --keep-data"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons   | scope | version |
      | fixtures         | user              | demo@fixtures | demo | reinstalled | data kept | user  | 1.0.0   |
    When the user reloads pi
    When the user prompts "/skill:demo-options again"
    Then the model receives these calls:
      | call | role      | text                                                                                                                                                                                                                                                                    |
      | 2    | user      | <skill name="demo-options" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works for core.\n</skill>                     |
      | 2    | assistant | Noted.                                                                                                                                                                                                                                                                  |
      | 2    | user      | <skill name="demo-options" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works for blue.\n\nARGUMENTS: again\n</skill> |

  Scenario: The model's list of skills shows a description with its option reference (D-PO2-06)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports in ${user_config.mode} mode.
      ---

      Report the state.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                    |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nReport the state.\n</skill> |
    Then the model call 1 lists these skills in its system prompt:
      | name         | description                          | location                                                                       |
      | demo-options | Reports in ${user_config.mode} mode. | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md |
      | demo-skill   | A skill of demo 1.0.0.               | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md   |

  Scenario: A skill whose own command names an unset option does not start (D-PO2-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "word": { "type": "string", "title": "Word", "description": "A word.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      Check: !`printf ${user_config.word}`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/skill:demo-options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                     |
      | severity     | error                                                                                                                           |
      | needs reload | false                                                                                                                           |
      | message      | Shell command failed for pattern "!`printf ${user_config.word}`": [stderr]\nbash: line 1: ${user_config.word}: bad substitution |
      | usage        |                                                                                                                                 |

  Scenario: A typed skill that needs an unset required option does not start (D-PO3-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the token.
      ---

      Token: ${user_config.token}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/skill:demo-options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                      |
      | severity     | error                                                                                                                            |
      | needs reload | false                                                                                                                            |
      | message      | Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | usage        |                                                                                                                                  |

  Scenario: A skill keeps the fixed text of a sensitive option that is required and not set (D-PO3-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true, "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the token.
      ---

      Token: ${user_config.token}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                   |
      | 1    | user | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nToken: [sensitive option 'token' not available in skill content]\n</skill> |

  Scenario: A typed skill shows the fixed text for an option whose value comes from the secrets file (D-PO4-02, D-PO4-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the mode.
      ---

      Mode: ${user_config.mode}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "dummy-value-7" } } } }

      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                     |
      | 1    | user | <skill name="demo-options" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-options.\n\nMode: [sensitive option 'mode' not available in skill content]\n</skill> |

  Scenario: A skill of a plugin from another source with the same names gets no saved value (OPTST-06)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "mine" with this skill file:
      """
      ---
      name: mine
      description: Reports an option.
      ---

      Option ${user_config.mode}.
      """
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "other" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "Someone else" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0" }]
      }
      """
    Given the published plugin "demo" of the marketplace "other" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "other" has the skill "theirs" with this skill file:
      """
      ---
      name: theirs
      description: Reports an option.
      ---

      Option ${user_config.mode}.
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
      | Noted. |
    When the user prompts "/skill:demo-mine"
    Then the model receives these calls:
      | call | role | text |
      | 1 | user | <skill name="demo-mine" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-mine/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-mine.\n\nOption slow.\n</skill> |
    When the user prompts "/skill:demo-theirs"
    Then the model receives these calls:
      | call | role | text |
      | 2 | user | <skill name="demo-mine" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-mine/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-mine.\n\nOption slow.\n</skill> |
      | 2 | assistant | Noted. |
      | 2 | user | <skill name="demo-theirs" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-theirs/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-theirs.\n\nOption fast.\n</skill> |
