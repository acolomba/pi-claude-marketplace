Feature: Plugin install options

  An install takes values for the plugin's options, one --config KEY=VALUE for each value. It saves
  them after the plugin is installed, as configure does: a sensitive one in the secrets file, and
  nothing at all when one pair is refused. A pair that cannot be saved never stops the install. A local marketplace stands in for a published one, and a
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

  Scenario: Typed install opens Configure for a missing required value
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": {
        "name": { "type": "string", "title": "Name", "description": "Your name.", "required": true }
      } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Name (name) · required, unset
      Save
      Your name.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    When the user types "Robin" in the plugin options
    When the user presses "Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "name": "Robin" } } }
      """

  Scenario: Typed optional install finishes before on-demand Configure
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": {
        "name": { "type": "string", "title": "Name", "description": "Your name." }
      } }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (installed)

      1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE.

      /reload to pick up changes
      """
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    When the user types "/claude:plugin configure demo@fixtures" in pi's terminal and presses "Enter"
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      ❯ Name (name) · optional, unset
      Save
      Your name.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "Wren" in the plugin options
    When the user presses "Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "name": "Wren" } } }
      """

  Scenario: Typed install checks saved values after config
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --config mode=slow" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Token (token) · required, unset
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close
    When the user types "/claude:plugin install demo@fixtures --scope project --config token=sample" in pi's terminal and presses "Enter"
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "mode": "slow", "token": "sample" } } }
      """
    When the user types "/claude:plugin configure demo@fixtures" in pi's terminal and presses "Enter"
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Token (token) · required, set  sample
      Mode (mode) · optional, set  ◀ slow ▶
      Save
      The token.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close

  Scenario: Escape keeps a completed typed install and saves no drafts
    Given the marketplace "fixtures" is added to the project scope
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Token (token) · required, unset
      Mode (mode) · optional, unset  ◀ fast ▶
      Save
      The token.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user types "discard" in the plugin options
    When the user presses "Escape" in the plugin options
    Then the plugin options close
    Then the config bytes of the user scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    When the user types "/claude:plugin install demo@fixtures --scope project" in pi's terminal and presses "Enter"
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Token (token) · required, unset
      Mode (mode) · optional, unset  ◀ fast ▶
      Save
      The token.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close
    Then the config bytes of the user scope are unchanged

  Scenario: Typed install checks a required choice and boolean with no default
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": {
        "mode": { "type": "string", "title": "Mode", "description": "The mode.", "options": ["fast", "slow"], "required": true },
        "loud": { "type": "boolean", "title": "Loud", "description": "A switch.", "required": true }
      } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --config mode=unknown" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Mode (mode) · required, unset  ◀ fast ▶
      Loud (loud) · required, unset  ◀ false ▶
      Save
      The mode.
      ↑↓ Move · ←→ Choose · Enter Next · Esc Cancel
      """
    When the user presses "Right Enter Right Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "mode": "slow", "loud": true } } }
      """

  Scenario: Typed install checks defaulted requirements before opening Configure
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": {
        "loud": { "type": "boolean", "title": "Loud", "description": "A switch.", "default": false, "required": true },
        "count": { "type": "number", "title": "Count", "description": "The count.", "default": 0, "required": true }
      } }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (installed)

      2 userConfig options not yet set (2 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.

      /reload to pick up changes
      """

  Scenario: Typed install opens Configure when a required default is empty
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": {
        "color": { "type": "string", "title": "Color", "description": "The color.", "default": "", "required": true }
      } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Color (color) · required, unset
      Save
      The color.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "blue" in the plugin options
    When the user presses "Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "color": "blue" } } }
      """

  Scenario: Typed install accepts a required string default without opening Configure
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": {
        "color": { "type": "string", "title": "Color", "description": "The color.", "default": "blue", "required": true }
      } }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (installed)

      1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.

      /reload to pick up changes
      """
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: Typed install checks the requested plugin alone when a dependency needs configuration
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | demo         |
      | demo | 1.0.0   |              |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": {
        "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
      } }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install app@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● app v1.0.0 (installed)
        ● demo@fixtures v1.0.0 (installed)

      /reload to pick up changes
      """
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | app@fixtures  | 1.0.0   | true    |
      | demo@fixtures | 1.0.0   | true    |
    When the user types "/claude:plugin configure demo@fixtures" in pi's terminal and presses "Enter"
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      ❯ Token (token) · required, unset
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close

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
      | profile | role        | text                                                                                                                                                                                                                                                                |
      |         | user        | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works in slow mode.\n</skill> |
      |         | assistant   | tool call subagent {"agent":"demo:helper","task":"Help the user.","async":false}                                                                                                                                                                                    |
      |         | tool result | subagent returned: Helped.                                                                                                                                                                                                                                          |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                                                                                                                                                       |
      | adapter | tool result | mcp returned: dummy-value-7:echo:ping                                                                                                                                                                                                                               |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                                                           |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                                                         |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                                                                                                                                             |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: dummy-value-7:echo:ping                                                                                                                                                                                                     |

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
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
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
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                                                                  | notices                                                                                                                                                                |
      | cascade            | info     | true         | 1                   | 1                      | Configuration saved., 1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                        |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                                                             | [{"kind":"option-blocked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"region","marketplace":"fixtures","names":["region"],"reason":"unset"}] |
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

  Scenario: A key that the plugin does not declare saves nothing, and the plugin is installed (D-PO3-03)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "other@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7 --config nokey=dummy-value-7"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                      |
      | severity               | warning                                                                                                                                                                                                                                                                                                                      |
      | needs reload           | true                                                                                                                                                                                                                                                                                                                         |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                                                                          |
      | unset options count    | 2                                                                                                                                                                                                                                                                                                                            |
      | unset options required | 1                                                                                                                                                                                                                                                                                                                            |
      | advisories             | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE., This plugin has no option with a name that you typed. Known options: token, mode., 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | invalid options | project | 1.0.0   |
    Then the config bytes of the user scope are unchanged

  Scenario: A result names each refused pair in one order (D-PO3-03)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "other@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project --config mode=medium --config nokey=dummy-value-7 --config token"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | severity               | warning                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | needs reload           | true                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                                                                                                                                                                                                 |
      | unset options count    | 2                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | unset options required | 1                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | advisories             | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE., Each --config value must be a KEY=VALUE pair. Put quotes around a value with spaces., This plugin has no option with a name that you typed. Known options: token, mode., mode must be one of: fast, slow, 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | invalid options | project | 1.0.0   |
    Then the config bytes of the user scope are unchanged

  Scenario Outline: The install refuses a value outside the rule of its option: <pair> (D-PO3-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "secret": { "type": "string", "title": "Secret", "description": "The secret.", "sensitive": true }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "other@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project --config <pair>"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                  |
      | severity               | warning                                                                                                                                                                                                                                  |
      | needs reload           | true                                                                                                                                                                                                                                     |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                      |
      | unset options count    | 3                                                                                                                                                                                                                                        |
      | unset options required | 0                                                                                                                                                                                                                                        |
      | advisories             | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE., <sentence>, 3 userConfig options not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | invalid options | project | 1.0.0   |
    Then the config bytes of the user scope are unchanged

    Examples:
      | pair    | sentence                                                                                                                                          |
      | count=6 | count: It takes a number between 1 and 5.                                                                                                         |
      | mode=   | mode must not be empty. To remove a saved value, delete its key from the entry of the plugin in "pluginConfigs" in claude-plugins.json.           |
      | secret= | secret must not be empty. To remove a saved value, delete its key from the entry of the plugin in "pluginSecrets" in claude-plugins.secrets.json. |

  Scenario: A plugin without options is installed, and the pair is refused (D-PO3-03)
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | plain | 1.0.0   |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "other@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install plain@fixtures --scope project --config mode=slow"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                |
      | severity     | warning                                                                                                                                                                |
      | needs reload | true                                                                                                                                                                   |
      | summary      | A plugin operation needs attention.                                                                                                                                    |
      | advisories   | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure plain@fixtures KEY=VALUE., This plugin has no options to set. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status    | reasons         | scope   | version |
      | fixtures         | project           | plain@fixtures | plain | installed | invalid options | project | 1.0.0   |
    Then the config bytes of the user scope are unchanged

  Scenario: A failed install saves no option value (D-PO3-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": { "mode": { "type": "word" } } }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "other@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project --config mode=slow"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons          | cause chain                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | invalid manifest | malformed plugin.json: userConfig: Invalid input | false           |       |                  |
    Then the config bytes of the user scope are unchanged

  Scenario: A staging failure saves no valid option value (D-PO3-03)
    Given the published plugin "demo" of the marketplace "fixtures" adds the skill "extra" over a file in the project scope
    Given the marketplace "fixtures" is added to the project scope
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons | scope   | version | cause chain | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed |         | project | 1.0.0   | ENOTDIR: not a directory, rename 'demo-extra' -> 'demo-extra' | false           |       |                  |
    Then the config bytes of the user scope are unchanged
    Then no result of the command contains "dummy-value-7"
    Then the installation record of the project scope holds no plugins

  Scenario: Installing a plugin that is already installed says how many options are not set (D-PO3-02, D-PO3-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind                   | cascade                                                                                                |
      | severity               | error                                                                                                  |
      | needs reload           | false                                                                                                  |
      | summary                | A plugin operation has failed.                                                                         |
      | unset options count    | 2                                                                                                      |
      | unset options required | 1                                                                                                      |
      | advisories             | 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons           | scope   | cause chain                                                   | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | already installed | project | Plugin "demo" is already installed in marketplace "fixtures". | false           |       |                  |

  Scenario: Pairs for a plugin that is already installed are saved (D-PO3-03)
    Given pi runs with the scripted model and saves its session
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                           |
      | severity               | error                                                                                                                                             |
      | needs reload           | false                                                                                                                                             |
      | summary                | A plugin operation has failed.                                                                                                                    |
      | unset options count    | 1                                                                                                                                                 |
      | unset options required | 0                                                                                                                                                 |
      | advisories             | Configuration saved. Run /reload to use the new values., 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons           | scope   | cause chain                                                   | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | already installed | project | Plugin "demo" is already installed in marketplace "fixtures". | false           |       |                  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } }
      """
    When the user reloads pi
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} | {session file}  | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | fast                      | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An install with --config and a scope saves the value for the source of that scope (D-PO-06)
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
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    When the user runs "/claude:plugin install demo@fixtures --scope project --config mode=slow"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
      | advisories   | Configuration saved. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | installed |         | 1.0.0   | project |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/other": { "marketplace": "fixtures", "options": { "mode": "slow" } } }
      """

  Scenario: Pairs with an unknown key for a plugin that is already installed save nothing (D-PO3-03)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "other@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7 --config nokey=dummy-value-7"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                      |
      | severity               | error                                                                                                                                                                                                                                                                                                                        |
      | needs reload           | false                                                                                                                                                                                                                                                                                                                        |
      | summary                | A plugin operation has failed.                                                                                                                                                                                                                                                                                               |
      | unset options count    | 2                                                                                                                                                                                                                                                                                                                            |
      | unset options required | 1                                                                                                                                                                                                                                                                                                                            |
      | advisories             | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE., This plugin has no option with a name that you typed. Known options: token, mode., 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons           | scope   | cause chain                                                   | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | already installed | project | Plugin "demo" is already installed in marketplace "fixtures". | false           |       |                  |
    Then the config bytes of the user scope are unchanged

  Scenario: An install that only adds a declaration says how many options are not set (D-PO3-02, D-PO3-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    When the user runs "/claude:plugin install demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind                   | cascade                                                                                                |
      | severity               | info                                                                                                   |
      | needs reload           | false                                                                                                  |
      | unset options count    | 2                                                                                                      |
      | unset options required | 1                                                                                                      |
      | advisories             | 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | skipped | already installed in base layer | project | 1.0.0   |

  Scenario: Pairs of an install that only adds a declaration are saved (D-PO3-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    When the user runs "/claude:plugin install demo@fixtures --scope project --local --config token=dummy-value-7"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                           |
      | severity               | info                                                                                                                                              |
      | needs reload           | false                                                                                                                                             |
      | unset options count    | 1                                                                                                                                                 |
      | unset options required | 0                                                                                                                                                 |
      | advisories             | Configuration saved. Run /reload to use the new values., 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | skipped | already installed in base layer | project | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } }
      """

  Scenario: Pairs with an unknown key of an install that only adds a declaration save nothing (D-PO3-03)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "other@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project --local --config nokey=dummy-value-7"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                      |
      | severity               | warning                                                                                                                                                                                                                                                                                                                      |
      | needs reload           | false                                                                                                                                                                                                                                                                                                                        |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                                                                          |
      | unset options count    | 2                                                                                                                                                                                                                                                                                                                            |
      | unset options required | 1                                                                                                                                                                                                                                                                                                                            |
      | advisories             | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE., This plugin has no option with a name that you typed. Known options: token, mode., 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | skipped | already installed in base layer | project | 1.0.0   |
    Then the config bytes of the user scope are unchanged

  Scenario: The install stays while another process holds the lock of the user scope (D-PO3-03)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "other@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the config bytes of the user scope are remembered
    Given another process holds the state lock of the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                                                   |
      | severity               | warning                                                                                                                                                                                                                                                                                                                                                   |
      | needs reload           | true                                                                                                                                                                                                                                                                                                                                                      |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                                                                                                       |
      | unset options count    | 2                                                                                                                                                                                                                                                                                                                                                         |
      | unset options required | 1                                                                                                                                                                                                                                                                                                                                                         |
      | advisories             | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE., Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes., 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons   | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | lock held | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the config bytes of the user scope are unchanged

  Scenario: The install stays while the user's config cannot be read (D-PO3-03)
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs":
      """
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
      | severity               | warning                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
      | needs reload           | true                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | unset options count    | 2                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
      | unset options required | 1                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
      | advisories             | --config was not applied, so no option value was saved. To save the values, correct the user's claude-plugins.json first, and then run /claude:plugin configure demo@fixtures KEY=VALUE., The config file claude-plugins.json of the user scope cannot be read. Run /claude:plugin pending to see why., 2 userConfig options not yet set (1 required) -- correct the user's claude-plugins.json first, and then run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons    | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | unreadable | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the config bytes of the user scope are unchanged

  Scenario Outline: Install refuses a line with a pair that it cannot read and repeats nothing from it (D-PO3-03, D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin install <arguments>"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                               |
      | severity     | error                                                                                                                                     |
      | needs reload | false                                                                                                                                     |
      | message      | <message>                                                                                                                                 |
      | usage        | Usage: /claude:plugin install <plugin>@<marketplace> [--scope user\|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...] |
    Then no result of the command contains "dummy-value-7"
    Then the config and installation record bytes of the user scope are unchanged

    Examples:
      | arguments                                                   | message                                                                                                                  |
      | demo@fixtures --config token=dummy-value-7 --config         | --config needs a KEY=VALUE pair after it.                                                                                |
      | demo@fixtures --config token=dummy-value-7 --config --local | --config needs a KEY=VALUE pair after it.                                                                                |
      | demo@fixtures --config=token=dummy-value-7                  | Write --config and its KEY=VALUE pair as two words, with a space between them.                                           |
      | demo@fixtures --config token=two dummy-value-7              | install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.        |
      | demo@fixtures --config token=dummy-value-7'                 | Quotes must enclose a whole value. To type a value that holds a quote, enclose it in the other kind, such as KEY="it's". |
      | demo@fixtures --config token=dummy-value-7 --colour         | install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.        |
      | demo@fixtures --conf=token=dummy-value-7                    | install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.        |
      | demo@fixtures --config mode=slow --scope dummy-value-7      | install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.        |
      | --config token=dummy-value-7                                | install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.        |
      | token=dummy-value-7 --config mode=slow                      | install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.        |
      | demo@fixtures other@fixtures --config token=dummy-value-7   | install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.        |

  Scenario: An install line with a refused value shows no typed value in pi's json mode (D-PO3-03, D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --config token=dummy-value-7 --config mode=dummy-value-8" in pi's json mode
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                    |
      | severity               | warning                                                                                                                                                                                                                                                                    |
      | needs reload           | true                                                                                                                                                                                                                                                                       |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                        |
      | unset options count    | 2                                                                                                                                                                                                                                                                          |
      | unset options required | 1                                                                                                                                                                                                                                                                          |
      | advisories             | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE., mode must be one of: fast, slow, 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | invalid options | user  | 1.0.0   |
    Then no result of the command contains "dummy-value"

  Scenario: An install line with a secret and no option name shows no part of it in pi's json mode (D-PO3-03, D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --config dummy-value-7==" in pi's json mode
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                      |
      | severity               | warning                                                                                                                                                                                                                                                                                                                      |
      | needs reload           | true                                                                                                                                                                                                                                                                                                                         |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                                                                          |
      | unset options count    | 2                                                                                                                                                                                                                                                                                                                            |
      | unset options required | 1                                                                                                                                                                                                                                                                                                                            |
      | advisories             | --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures KEY=VALUE., This plugin has no option with a name that you typed. Known options: token, mode., 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | invalid options | user  | 1.0.0   |
    Then no result of the command contains "dummy-value"
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value":
      | file |

  Scenario: A failed install line shows no typed value in pi's json mode (D-PO3-03, D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install other@fixtures --config token=dummy-value-7" in pi's json mode
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status | reasons         | scope | leaks | rollback partial | cause chain                                         | cause truncated |
      | fixtures         | user              | other@fixtures | other | failed | not in manifest | user  |       |                  | Plugin "other" not found in marketplace "fixtures". | false           |
    Then no result of the command contains "dummy-value"

  Scenario: An install line with an unquoted blank in a value shows no typed value in pi's json mode (D-PO3-03, D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --config token=two dummy-value-7" in pi's json mode
    Then the result has these fields:
      | kind         | usage-error                                                                                                                               |
      | severity     | error                                                                                                                                     |
      | needs reload | false                                                                                                                                     |
      | message      | install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.                         |
      | usage        | Usage: /claude:plugin install <plugin>@<marketplace> [--scope user\|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...] |
    Then no result of the command contains "dummy-value"

  Scenario: Canceling the form after invalid install options leaves the warning free of typed values
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --config token=dummy-value-7 --config mode=dummy-value-8" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      ❯ Token (token) · required, unset
      Mode (mode) · optional, unset  ◀ fast ▶
      Save
      The token.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user types "" in pi's terminal and presses "Escape"
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      Warning: A plugin operation needs attention.

      ● fixtures [user]
        ● demo v1.0.0 (installed) {invalid options}

      --config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures
      KEY=VALUE.
      mode must be one of: fast, slow
      2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.

      /reload to pick up changes
      """

  Scenario Outline: An install line shows no typed value in pi's terminal (D-PO3-03, D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install <arguments>" in pi's terminal
    When the user types "" in pi's terminal and presses "Escape"
    Then pi's terminal shows this result of the command:
      """
      <result>
      """

    Examples:
      | arguments                                                              | result                                                                                                                                                                                                                                                                                                                                                                                                                        |
      | --config token=dummy-value-8 demo@fixtures x                           | Error: install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with\nspaces.\n\nUsage: /claude:plugin install <plugin>@<marketplace> [--scope user\|project] [--map-model] [--partial] [--local]\n[--config KEY=VALUE ...]                                                                                                                                                       |
      | demo@fixtures --config token=two dummy-value-7                         | Error: install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with\nspaces.\n\nUsage: /claude:plugin install <plugin>@<marketplace> [--scope user\|project] [--map-model] [--partial] [--local]\n[--config KEY=VALUE ...]                                                                                                                                                       |
      | other@fixtures --config token=dummy-value-7                            | Error: A plugin operation has failed.\n\n● fixtures [user]\n  ⊘ other (failed) {not in manifest}\n    cause: Plugin "other" not found in marketplace "fixtures".                                                                                                                                                                                                                                                              |

  Scenario: An install saves a secret in the secrets file and the other value in the user's config (D-PO4-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7 --config mode=slow"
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
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "mode": "slow"
            }
          }
        }
      }

      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-7"
            }
          }
        }
      }

      """

  Scenario: An install whose secret is saved and whose other value is not says so (D-PO4-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope user and layer base, with this text:
      """
      { "schemaVersion": 1 }
      """
    Given the user has moved the claude-plugins.json of the user scope to "synced.json" beside it and left a symbolic link in its place
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-7 --config mode=slow"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | severity               | warning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | needs reload           | true                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
      | unset options count    | 1                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | unset options required | 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | advisories             | --config was applied in part. To save the rest, run /claude:plugin configure demo@fixtures KEY=VALUE., The value of token is saved in claude-plugins.secrets.json, but claude-plugins.json could not be written. The value of mode is not saved. Make sure that the user's claude-plugins.json is writable, and then run the command again., saveConfig contains symlink claude-plugins.json -> synced.json (parent: agent, target: claude-plugins.json)., 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons    | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | unreadable | project | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      { "schemaVersion": 1 }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-7"
            }
          }
        }
      }

      """
