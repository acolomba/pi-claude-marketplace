Feature: Agent options

  An agent's file holds the option value that the user saved, or else the
  default that the plugin's manifest declares, because pi-subagents reads the
  file itself. The start of a session writes a changed value into it. A local
  marketplace stands in for a published one, and a scripted model for a real one.

  Scenario: An agent's staged body shows a plugin option's default and hides a sensitive one (PG-CORE-03, D-PG10-09)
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
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "default": "abc123", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps with the task." with this body:
      """
      Mode ${user_config.mode}, token ${user_config.token}.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-helper.md" with this text:
      """
      ---
      name: demo:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-demo-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/helper.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Mode fast, token [sensitive option 'token' not available in skill content].
      """

  Scenario: An agent runs with a saved value letter for letter, and no command in it runs (D-PO2-02)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "worker" described as "Does the task." with this body:
      """
      Follow this note: ${user_config.note}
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
      | reply           | tool     | arguments                                                   |
      |                 | subagent | {"agent":"demo:worker","task":"Do the task.","async":false} |
      | Done.           |          |                                                             |
      | It is finished. |          |                                                             |
    When the user prompts "Ask the worker."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-worker.md" of the user scope, which reads:
      """
      Follow this note: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`
      """
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 1    | user        | Ask the worker.                                                                |
      | 2    | user        | task Do the task.                                                              |
      | 3    | user        | Ask the worker.                                                                |
      | 3    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 3    | tool result | subagent returned: Done.                                                       |
    Then the project has no file "option-ran"

  Scenario: An agent gets a changed option value after one reload (D-PO2-05)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "worker" described as "Does the task." with this body:
      """
      Follow this note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "core" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply           | tool     | arguments                                                   |
      |                 | subagent | {"agent":"demo:worker","task":"Do the task.","async":false} |
      | Done.           |          |                                                             |
      | It is finished. |          |                                                             |
      |                 | subagent | {"agent":"demo:worker","task":"Do the task.","async":false} |
      | Done.           |          |                                                             |
      | It is finished. |          |                                                             |
    When the user prompts "Ask the worker."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-worker.md" of the user scope, which reads:
      """
      Follow this note: core
      """
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 1    | user        | Ask the worker.                                                                |
      | 2    | user        | task Do the task.                                                              |
      | 3    | user        | Ask the worker.                                                                |
      | 3    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 3    | tool result | subagent returned: Done.                                                       |
    When the user runs "/claude:plugin configure demo@fixtures note=blue"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "Ask the worker again."
    Then the agent's model call 5 runs on the body of the agent file "pi-claude-marketplace-demo-worker.md" of the user scope, which reads:
      """
      Follow this note: blue
      """
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 4    | user        | Ask the worker.                                                                |
      | 4    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 4    | tool result | subagent returned: Done.                                                       |
      | 4    | assistant   | It is finished.                                                                |
      | 4    | user        | Ask the worker again.                                                          |
      | 5    | user        | task Do the task.                                                              |
      | 6    | user        | Ask the worker.                                                                |
      | 6    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 6    | tool result | subagent returned: Done.                                                       |
      | 6    | assistant   | It is finished.                                                                |
      | 6    | user        | Ask the worker again.                                                          |
      | 6    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 6    | tool result | subagent returned: Done.                                                       |

  Scenario: A saved value that names a skill of the plugin stays as the user wrote it in an agent (D-PO2-02)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "helper" with this skill file:
      """
      ---
      name: helper
      description: Explains the house rules.
      ---

      Read the rules.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "worker" described as "Does the task." with this body:
      """
      Follow this note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "demo:helper" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply           | tool     | arguments                                                   |
      |                 | subagent | {"agent":"demo:worker","task":"Do the task.","async":false} |
      | Done.           |          |                                                             |
      | It is finished. |          |                                                             |
    When the user prompts "Ask the worker."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-worker.md" of the user scope, which reads:
      """
      Follow this note: demo:helper
      """
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 1    | user        | Ask the worker.                                                                |
      | 2    | user        | task Do the task.                                                              |
      | 3    | user        | Ask the worker.                                                                |
      | 3    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 3    | tool result | subagent returned: Done.                                                       |

  Scenario: A reinstall writes the saved value into the agent at once (D-PO2-01)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "worker" described as "Does the task." with this body:
      """
      Follow this note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "core" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "note": "blue" }
      """
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | reinstalled |         | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-worker.md" with this text:
      """
      ---
      name: demo:worker
      description: Does the task.
      aliases: pi-claude-marketplace-demo-worker
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: worker
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/worker.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Follow this note: blue
      """

  Scenario: An agent goes back to the option reference when the saved value no longer fits (D-PO2-07)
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
          "count": { "type": "number", "title": "Count", "description": "The count.", "required": false, "min": 1, "max": 5 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "worker" described as "Does the task." with this body:
      """
      Count: ${user_config.count}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 3 } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "count": 9 }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | count: It takes a number between 1 and 5., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-worker.md" with this text:
      """
      ---
      name: demo:worker
      description: Does the task.
      aliases: pi-claude-marketplace-demo-worker
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: worker
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/worker.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Count: ${user_config.count}
      """

  Scenario: An agent file that the user edited keeps its text after a saved value changed (D-PO2-05)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "worker" described as "Does the task." with this body:
      """
      Follow this note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "core" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the user has edited the file "pi-claude-marketplace-demo-worker.md" in the agents folder of the user scope to hold this text:
      """
      ---
      name: demo:worker
      description: Does the task.
      aliases: pi-claude-marketplace-demo-worker
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: worker
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/worker.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Follow this note: core, and my own rule.
      """
    When the user runs "/claude:plugin configure demo@fixtures note=blue"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    Then the session reports no results
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-worker.md" with this text:
      """
      ---
      name: demo:worker
      description: Does the task.
      aliases: pi-claude-marketplace-demo-worker
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: worker
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/worker.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Follow this note: core, and my own rule.
      """

  Scenario: An agent shows a saved value letter for letter in a skill that it preloads, and a new value after one reload (D-PO2-02, D-PO2-05)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/helper/SKILL.md" with this text:
      """
      ---
      name: helper
      description: Explains the house rules.
      ---
      Note: ${user_config.note}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description    | skills | body              |
      | worker.md | worker | Does the task. | helper | Follow the skill. |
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
      | reply           | tool     | arguments                                                   |
      |                 | subagent | {"agent":"demo:worker","task":"Do the task.","async":false} |
      | Done.           |          |                                                             |
      | It is finished. |          |                                                             |
      |                 | subagent | {"agent":"demo:worker","task":"Do the task.","async":false} |
      | Done.           |          |                                                             |
      | It is finished. |          |                                                             |
    When the user prompts "Ask the worker."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-worker.md" of the user scope, which reads:
      """
      Follow the skill.

      Base directory for this skill: {agent dir}/pi-claude-marketplace/resources/skills/demo-helper

      Note: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`
      """
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 1    | user        | Ask the worker.                                                                |
      | 2    | user        | task Do the task.                                                              |
      | 3    | user        | Ask the worker.                                                                |
      | 3    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 3    | tool result | subagent returned: Done.                                                       |
    When the user runs "/claude:plugin configure demo@fixtures note=blue"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "Ask the worker again."
    Then the agent's model call 5 runs on the body of the agent file "pi-claude-marketplace-demo-worker.md" of the user scope, which reads:
      """
      Follow the skill.

      Base directory for this skill: {agent dir}/pi-claude-marketplace/resources/skills/demo-helper

      Note: blue
      """
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 4    | user        | Ask the worker.                                                                |
      | 4    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 4    | tool result | subagent returned: Done.                                                       |
      | 4    | assistant   | It is finished.                                                                |
      | 4    | user        | Ask the worker again.                                                          |
      | 5    | user        | task Do the task.                                                              |
      | 6    | user        | Ask the worker.                                                                |
      | 6    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 6    | tool result | subagent returned: Done.                                                       |
      | 6    | assistant   | It is finished.                                                                |
      | 6    | user        | Ask the worker again.                                                          |
      | 6    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 6    | tool result | subagent returned: Done.                                                       |
    Then the project has no file "option-ran"

  Scenario: An agent loses the value of an option after one reload when the user moves it to the secrets file (D-PO4-04)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "worker" described as "Does the task." with this body:
      """
      Follow this note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "core" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply           | tool     | arguments                                                   |
      |                 | subagent | {"agent":"demo:worker","task":"Do the task.","async":false} |
      | Done.           |          |                                                             |
      | It is finished. |          |                                                             |
      |                 | subagent | {"agent":"demo:worker","task":"Do the task.","async":false} |
      | Done.           |          |                                                             |
      | It is finished. |          |                                                             |
    When the user prompts "Ask the worker."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-worker.md" of the user scope, which reads:
      """
      Follow this note: core
      """
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 1    | user        | Ask the worker.                                                                |
      | 2    | user        | task Do the task.                                                              |
      | 3    | user        | Ask the worker.                                                                |
      | 3    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 3    | tool result | subagent returned: Done.                                                       |
    When the user moves the option "note" of the plugin "demo@fixtures" by hand from claude-plugins.json to a secrets file with the mode 600
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "core" } } } }
      """
    When the user reloads pi
    Then the session reports no results
    When the user prompts "Ask the worker again."
    Then the agent's model call 5 runs on the body of the agent file "pi-claude-marketplace-demo-worker.md" of the user scope, which reads:
      """
      Follow this note: [sensitive option 'note' not available in skill content]
      """
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 4    | user        | Ask the worker.                                                                |
      | 4    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 4    | tool result | subagent returned: Done.                                                       |
      | 4    | assistant   | It is finished.                                                                |
      | 4    | user        | Ask the worker again.                                                          |
      | 5    | user        | task Do the task.                                                              |
      | 6    | user        | Ask the worker.                                                                |
      | 6    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 6    | tool result | subagent returned: Done.                                                       |
      | 6    | assistant   | It is finished.                                                                |
      | 6    | user        | Ask the worker again.                                                          |
      | 6    | assistant   | tool call subagent {"agent":"demo:worker","task":"Do the task.","async":false} |
      | 6    | tool result | subagent returned: Done.                                                       |
