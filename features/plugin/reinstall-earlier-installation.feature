Feature: Plugin reinstall earlier installation

  An earlier release left out hooks that this release runs. A reinstall with no name restores
  them in both scopes, and each plugin keeps its version (D-RG17-01). With --keep-data, each
  plugin also keeps its data (D-RG17-17). Hooks that Pi cannot run,
  installed with --partial and then replaced at the same version, stand in for the upgrade.

  Scenario: A reinstall with no name restores the hooks that an earlier release left out, in both scopes, and keeps the plugins' data
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 1.0.0   |
    Given the published plugin "alpha" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PermissionRequest": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the published plugin "beta" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": {
        "PreToolUse": [{ "matcher": "Read", "hooks": [{ "type": "command", "command": "true" }] }],
        "PermissionRequest": [{ "hooks": [{ "type": "command", "command": "true" }] }]
      } }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install alpha@fixtures --scope user --partial"
    Given the user has run "/claude:plugin install beta@fixtures --scope project --partial"
    Given the plugin "alpha@fixtures" has written the file "alpha.txt" with the text "Kept by the user." to its data directory in the user scope
    Given the plugin "beta@fixtures" has written the file "beta.txt" with the text "Kept by the project." to its data directory in the project scope
    Given the published plugin "alpha" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event      | matcher |
      | alpha-guard | PreToolUse | Bash    |
    Given the published plugin "beta" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event       | matcher |
      | beta-read | PreToolUse  | Read    |
      | beta-log  | PostToolUse | Bash    |
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo hello"} |
      | Done. |      |                          |
      |       | bash | {"command":"echo again"} |
      | Done. |      |                          |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id             | name  | status      | reasons                  | scope | from  | to    |
      | fixtures         | user              | alpha@fixtures | alpha | will update | components now supported | user  | 1.0.0 | 1.0.0 |
    When the user prompts "say hello"
    Then the model receives these calls:
      | call | role        | text                                    |
      | 1    | user        | say hello                               |
      | 2    | user        | say hello                               |
      | 2    | assistant   | tool call bash {"command":"echo hello"} |
      | 2    | tool result | bash returned: hello\n                  |
    Then the hooks record no runs
    When the user runs "/claude:plugin reinstall --keep-data"
    Then the result has these fields:
      | kind                | cascade          |
      | severity            | info             |
      | needs reload        | true             |
      | tally failures      | 0                |
      | tally label         | Plugin reinstall |
      | tally success count | 2                |
      | tally warnings      | 0                |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status      | reasons   | scope   | version |
      | fixtures         | project           | beta@fixtures  | beta  | reinstalled | data kept | project | 1.0.0   |
      | fixtures         | user              | alpha@fixtures | alpha | reinstalled | data kept | user    | 1.0.0   |
    Then the data directory of "beta@fixtures" in the project scope holds these files:
      | file     | text                 |
      | beta.txt | Kept by the project. |
    Then the data directory of "alpha@fixtures" in the user scope holds these files:
      | file      | text              |
      | alpha.txt | Kept by the user. |
    Then the hooks record no runs
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say it again"
    Then the model receives these calls:
      | call | role        | text                                    |
      | 3    | user        | say hello                               |
      | 3    | assistant   | tool call bash {"command":"echo hello"} |
      | 3    | tool result | bash returned: hello\n                  |
      | 3    | assistant   | Done.                                   |
      | 3    | user        | say it again                            |
      | 4    | user        | say hello                               |
      | 4    | assistant   | tool call bash {"command":"echo hello"} |
      | 4    | tool result | bash returned: hello\n                  |
      | 4    | assistant   | Done.                                   |
      | 4    | user        | say it again                            |
      | 4    | assistant   | tool call bash {"command":"echo again"} |
      | 4    | tool result | bash returned: again\n                  |
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | duration ms    | tool input               | tool response                                                                 | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                         | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Bash      | {tool use 1} |                | {"command":"echo again"} |                                                                               | {project dir} |                 | alpha-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/alpha | {agent dir}/pi-claude-marketplace/data/fixtures/alpha      | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo again"} | {"interrupted":false,"structuredContent":[{"type":"text","text":"again\\n"}],"stdout":"again\\n","stderr":""} | {project dir} |                 | beta-log    | {project dir}      | {home}/marketplaces/fixtures/plugins/beta  | {project dir}/.pi/pi-claude-marketplace/data/fixtures/beta | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Disabling and enabling a plugin restores a hook that an earlier release left out and keeps the plugin's data
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": {
        "PreToolUse": [{ "matcher": "Read", "hooks": [{ "type": "command", "command": "true" }] }],
        "PermissionRequest": [{ "hooks": [{ "type": "command", "command": "true" }] }]
      } }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --partial"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the user." to its data directory in the project scope
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event       | matcher |
      | demo-read | PreToolUse  | Read    |
      | demo-log  | PostToolUse | Bash    |
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo hello"} |
      | Done. |      |                          |
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has run "/claude:plugin enable demo@fixtures --scope project"
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say hello"
    Then the model receives these calls:
      | call | role        | text                                    |
      | 1    | user        | say hello                               |
      | 2    | user        | say hello                               |
      | 2    | assistant   | tool call bash {"command":"echo hello"} |
      | 2    | tool result | bash returned: hello\n                  |
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | duration ms    | tool input               | tool response                                                                 | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUse | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo hello"} | {"interrupted":false,"structuredContent":[{"type":"text","text":"hello\\n"}],"stdout":"hello\\n","stderr":""} | {project dir} |                 | demo-log  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text              |
      | notes.txt | Kept by the user. |
