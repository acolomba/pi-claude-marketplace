Feature: Plugin shared scope roots components

  When this project's .pi folder is the Pi agent folder, the store is the user's. The hooks and the
  MCP servers of every plugin in it run as the user's do, also those of a plugin that the user
  installed for the project while the folders were apart (D-SI-01). A local marketplace, a hook that
  records each run, a stub server, and a scripted model stand in for published and real ones.

  Background:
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """

  Scenario: A shared store's hook gets the saved secret in a project pi does not trust (D-SI-01)
    Given the project holds a pi settings file
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments                |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.token}"] |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has written the secrets file of the project scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given pi runs with the scripted model and its agent folder at this project's .pi folder, in an untrusted project
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments                 | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A shared store's skill runs its own hook in a project pi does not trust (D-SI-01)
    Given the project holds a pi settings file
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" with this skill file:
      """
      ---
      name: fancy
      description: Reports the status.
      hooks:
        PreToolUse:
          - matcher: Bash
            hooks:
              - type: command
                command: "echo 'not in this skill' >&2; exit 2"
      ---

      Report the status.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given pi runs with the scripted model and its agent folder at this project's .pi folder, in an untrusted project
    Given the scripted model plays these steps:
      | reply | tool | arguments                     |
      |       | bash | {"command":"echo from-model"} |
      | Done. |      |                               |
    When the user prompts "/skill:demo-fancy"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                               |
      | 1    | user        | <skill name="demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy.\n\nReport the status.\n</skill> |
      | 2    | user        | <skill name="demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy.\n\nReport the status.\n</skill> |
      | 2    | assistant   | tool call bash {"command":"echo from-model"}                                                                                                                                                                                                       |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [echo 'not in this skill' >&2; exit 2]: not in this skill                                                                                                                                                 |

  @mcp
  Scenario: A shared store's server gets its saved secret (D-SI-01, D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --config token=core-7", which did not fail
    Given the user has written the secrets file of the project scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given pi runs with the scripted model, the mcp implementation, and its agent folder at this project's .pi folder
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |

  @mcp
  Scenario: A shared store's server gets the value of an option that is no secret (D-SI-01, D-PG10-23)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core-7" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and its agent folder at this project's .pi folder
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |

  # The entry keeps the paths of the files that held the secret at the install.
  @adapter-only
  Scenario: The model gets [secret] in the answer of a shared store's server that reads the secret from the user's former folder (D-SI-01, D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and its agent folder at this project's .pi folder
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      |         | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: [secret]:echo:ping                                              |

  @mcp
  Scenario: A plugin that the user installed runs its hook and its server with the saved secret in a project that shares the store (D-SI-01, D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments                |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.token}"] |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given this project's .pi folder is a symbolic link to pi's agent folder
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |
    Then the hooks record these runs:
      | event            | session | prompt        | cwd           | transcript path | arguments          | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | call the stub | {project dir} |                 | option-hook core-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | core-7                     | first                  | first             | 1          | 1                         | {pi pid}   |
