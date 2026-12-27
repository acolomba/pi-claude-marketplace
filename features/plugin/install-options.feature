Feature: Plugin install options

  An install takes values for the plugin's options, one --config KEY=VALUE for each value. It saves
  them after the plugin is installed, as configure does, and all of them or none. A pair that
  cannot be saved never stops the install. A local marketplace stands in for a published one, and a
  scripted model and stub servers for real ones.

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
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "options": ["fast", "slow"], "default": "fast" }
        }
      }
      """

  @mcp
  Scenario: Values given at the install reach a hook, a server, a skill, and an agent after one reload (D-PO3-03)
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      The skill works in ${user_config.mode} mode.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps the user." with this body:
      """
      The agent works in ${user_config.mode} mode.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the project holds a pi settings file
    Given the mcp implementation allows the project's plugin mcp servers
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the scripted model plays these steps, then calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', and replies "Done.":
      | reply   | tool     | arguments                                                     |
      |         | subagent | {"agent":"demo:helper","task":"Help the user.","async":false} |
      | Helped. |          |                                                               |
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7 --config mode=slow"
    Then the command reports these results:
      | kind    | severity | needs reload | advisories           |
      | cascade | info     | true         | Configuration saved. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    When the user prompts "/skill:demo-options"
    Then the hooks record these runs:
      | event            | session | prompt              | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | /skill:demo-options | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-helper.md" of the project scope, which reads:
      """
      The agent works in slow mode.
      """
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                                                                                                                                                            |
      |         | user        | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works in slow mode.\n</skill> |
      |         | assistant   | tool call subagent {"agent":"demo:helper","task":"Help the user.","async":false}                                                                                                                                                                                                |
      |         | tool result | subagent returned: Helped.                                                                                                                                                                                                                                                      |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                                                                                                                                                                   |
      | adapter | tool result | mcp returned: dummy-value-7:echo:ping                                                                                                                                                                                                                                           |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                                                                       |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                                                                     |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                                                                                                                                                         |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: dummy-value-7:echo:ping                                                                                                                                                                                                                 |

  Scenario: The last pair of a key wins, and a value begins after the first equals sign (D-PO3-03)
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install --config mode=slow demo@fixtures --config token=a=b --scope project --config mode=fast"
    Then the result has these fields:
      | kind         | cascade              |
      | severity     | info                 |
      | needs reload | true                 |
      | advisories   | Configuration saved. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "demo@fixtures": {
            "options": {
              "mode": "fast",
              "token": "a=b"
            }
          }
        }
      }

      """
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.local.json" file of the project scope does not exist

  @mcp
  Scenario: A server stays held back for an option that the install did not get (D-PO3-03, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true },
          "region": { "type": "string", "title": "Region", "description": "The region.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"team": {"command": "pi-features-absent-mcp-server", "args": ["--team", "${user_config.team}"]}, "region": {"command": "pi-features-absent-mcp-server", "args": ["--region", "${user_config.region}"]}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --config team=blue"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                                                                 | notices                                                                                                                                                                                      |
      | cascade            | info     | true         | 1                   | 1                      | Configuration saved., 1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                                              |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                                                            | [{"kind":"option-blocked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"region","marketplace":"fixtures","names":["region"],"reason":"unset"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  @mcp
  Scenario: Saving at the install brings the servers of the other scope up to date too (D-PO3-03, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7 --config mode=slow"
    Then the command reports these results:
      | kind    | severity | needs reload | advisories           |
      | cascade | info     | true         | Configuration saved. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_50c4b6a87a6b7b42}"
        },
        "directTools": "search",
        "toolPrefix": "mcp",
        "requestTimeoutMs": 1800000,
        "lifecycle": "lazy-keep-alive",
        "openUi": false,
        "_piClaudeMarketplace": {
          "plugin": "demo",
          "marketplace": "fixtures",
          "defaultFields": {
            "requestTimeoutMs": 1800000,
            "lifecycle": "lazy-keep-alive",
            "openUi": false
          }
        }
      }
      """
