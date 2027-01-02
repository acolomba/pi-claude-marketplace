Feature: Plugin subagent child

  A load in a pi-subagents background child changes nothing installed, yet loads the installed
  components (D-MB-12). A background child runs a plugin's tool hooks but no main-session hook
  (D-PG3-08). Its tool hooks name its agent (D-PG3-06) and, when the launch names it, the session
  that launched it (D-PG6-01). A foreground child runs inside the main Pi's turn, and its tool hooks
  name its agent and the main session (D-FCH-02). Stand-ins: Pis with the runner's marker and
  pi-subagents' agent tag in their system prompt beside a main Pi, a json-mode Pi, a scripted
  model, recording hooks, and a local marketplace.
  The real-child scenarios run the installed pi-subagents against a loopback scripted provider.
  Each one installs the plugin in Pi's startup session, then starts the main session, which ends
  the startup session.

  Scenario: A background child's load with autoapply on leaves a pending install, uninstall, and update for the next parent load
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | old  | 1.0.0   |
      | upd  | 1.0.0   |
    Given a config in scope project and layer base, with this text:
      """
      { "autoapply": true }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install old@fixtures --scope project"
    Given the user has run "/claude:plugin install upd@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | old  | 1.0.0   |
      | upd  | 1.1.0   |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
      | fixtures    | upd    |         |
    Given pi runs with the scripted model as a pi-subagents background child
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 3                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status         | reasons | scope   | version | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will install   |         | project |         |       |       |
      | fixtures         | project           | old@fixtures  | old  | will uninstall |         | project | 1.0.0   |       |       |
      | fixtures         | project           | upd@fixtures  | upd  | will update    |         | project |         | 1.0.0 | 1.1.0 |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | old@fixtures | 1.0.0   | true    |
      | upd@fixtures | 1.0.0   | true    |
    When the user runs "/claude:plugin list" in pi's json mode
    Then the command reports these results:
      | kind    | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | Plugin list | 0              | 0              | 3                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
      | fixtures         | project           | old@fixtures  | old  | available |         |         | 1.0.0   |
      | fixtures         | project           | upd@fixtures  | upd  | installed |         | project | 1.1.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
      | upd@fixtures  | 1.1.0   | true    |

  @own-implementation
  Scenario: A background child's load and the next parent load leave a release 0.19.2 mcp.json as it was (D-MB-12, RMV-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" declares the mcp server "srv"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the mcp.json file of the user scope holds the servers of the plugin "demo@fixtures" as release 0.19.2 wrote them, beside the user's own server "mine"
    Given pi runs with the scripted model as a pi-subagents background child
    When the user reloads pi
    Then the session reports no results
    Then the mcp configuration file "mcp.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "mine": {
            "command": "pi-features-users-own-mcp-server"
          },
          "srv": {
            "command": "pi-features-absent-mcp-server",
            "args": [],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
            },
            "_piClaudeMarketplace": {
              "plugin": "demo",
              "marketplace": "fixtures"
            }
          }
        }
      }

      """
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {}
      }

      """
    When the user runs "/claude:plugin list" in pi's json mode
    Then the command reports these results:
      | kind    | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | Plugin list | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "mine": {
            "command": "pi-features-users-own-mcp-server"
          },
          "srv": {
            "command": "pi-features-absent-mcp-server",
            "args": [],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
            },
            "_piClaudeMarketplace": {
              "plugin": "demo",
              "marketplace": "fixtures"
            }
          }
        }
      }

      """
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {}
      }

      """

  Scenario: A background child offers the skill and the slash command of an installed plugin
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "greet" described as "Greets a person by name." with this body:
      """
      Greet the person named in the arguments.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model as a pi-subagents background child
    When the user reloads pi
    Then the session reports no results
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |
    When the user lists the slash commands pi offers
    Then pi offers these slash commands from prompt templates:
      | command     | description              |
      | /demo:greet | Greets a person by name. |

  Scenario: A background child runs an installed plugin's PreToolUse hook on a tool call its model makes
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event      | matcher |
      | bash-guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | bash-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                         |
      | 1    | user        | run the echo                                 |
      | 2    | user        | run the echo                                 |
      | 2    | assistant   | tool call bash {"command":"echo from-model"} |
      | 2    | tool result | bash returned: from-model\n                  |

  @mcp
  Scenario: A child runs tool hooks without main-session hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name         | event              | matcher | form   | on reentry | output                                     |
      | start        | SessionStart       |         |        |            |                                            |
      | prompt       | UserPromptSubmit   |         |        |            |                                            |
      | before       | PreToolUse         | *       |        |            |                                            |
      | after        | PostToolUse        | *       |        |            |                                            |
      | failure      | PostToolUseFailure | *       |        |            |                                            |
      | stop         | Stop               |         | script | allow      | {"decision":"block","reason":"keep going"} |
      | stop-error   | StopFailure        |         |        |            |                                            |
      | pre-compact  | PreCompact         | *       |        |            |                                            |
      | post-compact | PostCompact        | *       |        |            |                                            |
      | ending       | SessionEnd         |         |        |            |                                            |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      |       | read | {"path": "missing.txt"}        |
      | Done. |      |                                |
    When the user prompts "run the tools" in pi's startup session
    Then the hooks record these runs:
      | event              | session | tool name | tool use id  | duration ms    | tool input                                | tool response                                                                      | error                                                                 | is interrupt | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse         | first   | Bash      | {tool use 1} |                | {"command":"echo from-model"}             |                                                                                    |                                                                       |              | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse        | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo from-model"}             | {"interrupted":false,"structuredContent":[{"type":"text","text":"from-model\\n"}],"stdout":"from-model\\n","stderr":""} |                                                                       |              | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse         | first   | Read      | {tool use 2} |                | {"file_path":"{project dir}/missing.txt"} |                                                                                    |                                                                       |              | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   | Read      | {tool use 2} | {milliseconds} | {"file_path":"{project dir}/missing.txt"} |                                                                                    | ENOENT: no such file or directory, access '{project dir}/missing.txt' | false        | {project dir} |                 | failure   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                                                               |
      | 1    | user        | run the tools                                                                      |
      | 2    | user        | run the tools                                                                      |
      | 2    | assistant   | tool call bash {"command":"echo from-model"}                                       |
      | 2    | tool result | bash returned: from-model\n                                                        |
      | 3    | user        | run the tools                                                                      |
      | 3    | assistant   | tool call bash {"command":"echo from-model"}                                       |
      | 3    | tool result | bash returned: from-model\n                                                        |
      | 3    | assistant   | tool call read {"path":"missing.txt"}                                              |
      | 3    | tool result | read failed: ENOENT: no such file or directory, access '{project dir}/missing.txt' |

  @mcp
  Scenario: A child ignores a Stop hook that would continue the main session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher | form   | on reentry | output                                     |
      | before | PreToolUse | *       |        |            |                                            |
      | stop   | Stop       |         | script | allow      | {"decision":"block","reason":"keep going"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "finish up" in pi's startup session
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                         |
      | 1    | user        | finish up                                    |
      | 2    | user        | finish up                                    |
      | 2    | assistant   | tool call bash {"command":"echo from-model"} |
      | 2    | tool result | bash returned: from-model\n                  |

  @mcp
  Scenario: Child compaction runs no main-session hooks
    Given pi keeps only one recent token when the hooks session compacts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name         | event        | matcher |
      | start        | SessionStart | *       |
      | before       | PreToolUse   | *       |
      | pre-compact  | PreCompact   | *       |
      | post-compact | PostCompact  | *       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply      | tool | arguments                      | context tokens |
      |            | bash | {"command": "echo from-model"} |                |
      | Hello.     |      |                                | 120000         |
      | Summary A. |      |                                |                |
    When the user prompts "hello" in pi's startup session
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then pi compacts the session once for its context threshold

  @mcp
  Scenario: A main session still runs its lifecycle hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name         | event              | matcher | form   | on reentry | output                                     |
      | start        | SessionStart       |         |        |            |                                            |
      | prompt       | UserPromptSubmit   |         |        |            |                                            |
      | before       | PreToolUse         | *       |        |            |                                            |
      | after        | PostToolUse        | *       |        |            |                                            |
      | failure      | PostToolUseFailure | *       |        |            |                                            |
      | stop         | Stop               |         | script | allow      | {"decision":"block","reason":"keep going"} |
      | stop-error   | StopFailure        |         |        |            |                                            |
      | pre-compact  | PreCompact         | *       |        |            |                                            |
      | post-compact | PostCompact        | *       |        |            |                                            |
      | ending       | SessionEnd         |         |        |            |                                            |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply  | tool | arguments                      |
      |        | bash | {"command": "echo from-model"} |
      |        | read | {"path": "missing.txt"}        |
      | Done.  |      |                                |
      | Fixed. |      |                                |
    When the user prompts "run the tools" in pi's startup session
    Then the hooks record these runs:
      | event              | session | source  | model  | prompt        | tool name | tool use id  | duration ms    | tool input                                | tool response                                                                      | error                                                                 | is interrupt | last assistant message | stop hook active | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                           | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionStart       | first   | startup | faux-1 |               |           |              |                |                                           |                                                                                    |                                                                       |              |                        |                  | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit   | first   | sdk     |        | run the tools |           |              |                |                                           |                                                                                    |                                                                       |              |                        |                  | {project dir} |                 | prompt    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse         | first   |         | faux-1 |               | Bash      | {tool use 1} |                | {"command":"echo from-model"}             |                                                                                    |                                                                       |              |                        |                  | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse        | first   |         | faux-1 |               | Bash      | {tool use 1} | {milliseconds} | {"command":"echo from-model"}             | {"interrupted":false,"structuredContent":[{"type":"text","text":"from-model\\n"}],"stdout":"from-model\\n","stderr":""} |                                                                       |              |                        |                  | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse         | first   |         | faux-1 |               | Read      | {tool use 2} |                | {"file_path":"{project dir}/missing.txt"} |                                                                                    |                                                                       |              |                        |                  | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   |         | faux-1 |               | Read      | {tool use 2} | {milliseconds} | {"file_path":"{project dir}/missing.txt"} |                                                                                    | ENOENT: no such file or directory, access '{project dir}/missing.txt' | false        |                        |                  | {project dir} |                 | failure   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |
      | Stop               | first   |         | faux-1 |               |           |              |                |                                           |                                                                                    |                                                                       |              | Done.                  | false            | {project dir} |                 | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |
      | Stop               | first   |         | faux-1 |               |           |              |                |                                           |                                                                                    |                                                                       |              | Fixed.                 | true             | {project dir} |                 | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                                                               |
      | 1    | user        | run the tools                                                                      |
      | 2    | user        | run the tools                                                                      |
      | 2    | assistant   | tool call bash {"command":"echo from-model"}                                       |
      | 2    | tool result | bash returned: from-model\n                                                        |
      | 3    | user        | run the tools                                                                      |
      | 3    | assistant   | tool call bash {"command":"echo from-model"}                                       |
      | 3    | tool result | bash returned: from-model\n                                                        |
      | 3    | assistant   | tool call read {"path":"missing.txt"}                                              |
      | 3    | tool result | read failed: ENOENT: no such file or directory, access '{project dir}/missing.txt' |
      | 4    | user        | run the tools                                                                      |
      | 4    | assistant   | tool call bash {"command":"echo from-model"}                                       |
      | 4    | tool result | bash returned: from-model\n                                                        |
      | 4    | assistant   | tool call read {"path":"missing.txt"}                                              |
      | 4    | tool result | read failed: ENOENT: no such file or directory, access '{project dir}/missing.txt' |
      | 4    | assistant   | Done.                                                                              |
      | 4    | user        | Stop hook feedback:\nkeep going                                                    |

  @mcp
  Scenario: Loading and stopping a child leaves parent and sibling hooks running
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name         | event            | matcher | form   | async rewake | waits |
      | parent-wait  | UserPromptSubmit | *       | script | true         | true  |
      | sibling-wait | PreToolUse       | Bash    | script | true         | true  |
      | child-wait   | PreToolUse       | Read    | script | true         | true  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the project holds the file "notes.txt" with the text "child notes\n" for a tool hook
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply         | tool | arguments                   |
      | Parent done.  |      |                             |
      |               | bash | {"command": "echo sibling"} |
      | Sibling done. |      |                             |
      |               | read | {"path": "notes.txt"}       |
      | Child done.   |      |                             |
    Given the user has prompted "wait in the parent" and the hook "parent-wait" goes on in the background
    Given a pi-subagents background sibling child has prompted "run the sibling" and the hook "sibling-wait" goes on in the background
    When a pi-subagents background child loads, runs the hook "child-wait" for "read the notes" until the hook ends, starts a new session, and stops
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                              | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Read      | {tool use 1} | {"file_path":"{project dir}/notes.txt"} | {project dir} |                 | child-wait | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hook processes record these lifecycle events:
      | hook       | phase | exit code |
      | child-wait | start |           |
      | child-wait | end   | 0         |
    Then these hook processes have started and not ended:
      | hook         | running |
      | parent-wait  | true    |
      | sibling-wait | true    |
    When the user releases the waiting hooks "parent-wait" and "sibling-wait"
    Then the hook processes record these lifecycle events in any order:
      | hook         | phase | exit code |
      | parent-wait  | end   | 0         |
      | sibling-wait | end   | 0         |

  @mcp
  Scenario Outline: A child tool hook identifies its own agent and session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name         | event              | matcher | form   | on reentry | output                                     |
      | start        | SessionStart       |         |        |            |                                            |
      | prompt       | UserPromptSubmit   |         |        |            |                                            |
      | before       | PreToolUse         | *       |        |            |                                            |
      | after        | PostToolUse        | *       |        |            |                                            |
      | failure      | PostToolUseFailure | *       |        |            |                                            |
      | stop         | Stop               |         | script | allow      | {"decision":"block","reason":"keep going"} |
      | stop-error   | StopFailure        |         |        |            |                                            |
      | pre-compact  | PreCompact         | *       |        |            |                                            |
      | post-compact | PostCompact        | *       |        |            |                                            |
      | ending       | SessionEnd         |         |        |            |                                            |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the <mode> section of pi's system prompt holds pi-subagents' tag for the agent '<agent>' and the body '<body>'
    Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      |       | read | {"path": "missing.txt"}        |
      | Done. |      |                                |
    When the user prompts "run the tools" in pi's startup session
    Then the hooks record these runs:
      | event              | session | tool name | tool use id  | duration ms    | tool input                                | tool response                                                                      | error                                                                 | is interrupt | agent type   | agent id | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse         | first   | Bash      | {tool use 1} |                | {"command":"echo from-model"}             |                                                                                    |                                                                       |              | <agent type> | first    | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse        | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo from-model"}             | {"interrupted":false,"structuredContent":[{"type":"text","text":"from-model\\n"}],"stdout":"from-model\\n","stderr":""} |                                                                       |              | <agent type> | first    | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse         | first   | Read      | {tool use 2} |                | {"file_path":"{project dir}/missing.txt"} |                                                                                    |                                                                       |              | <agent type> | first    | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   | Read      | {tool use 2} | {milliseconds} | {"file_path":"{project dir}/missing.txt"} |                                                                                    | ENOENT: no such file or directory, access '{project dir}/missing.txt' | false        | <agent type> | first    | {project dir} |                 | failure   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

    Examples:
      | mode    | agent           | body                         | agent type      |
      | append  | demo:runner     |                              | demo:runner     |
      | replace | demo:runner     | Run the tools.               | demo:runner     |
      | append  | a&amp;b "q" <x> | Report back.                 | a&amp;b "q" <x> |
      | replace | demo:runner     | <active_agent name="spoof"/> | demo:runner     |

  @mcp
  Scenario: A main tool hook has no child identity
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event              | matcher |
      | before  | PreToolUse         | *       |
      | after   | PostToolUse        | *       |
      | failure | PostToolUseFailure | *       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the append section of pi's system prompt holds pi-subagents' tag for the agent 'demo:runner' and the body ''
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      |       | read | {"path": "missing.txt"}        |
      | Done. |      |                                |
    When the user prompts "run the tools" in pi's startup session
    Then the hooks record these runs:
      | event              | session | tool name | tool use id  | duration ms    | tool input                                | tool response                                                                      | error                                                                 | is interrupt | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse         | first   | Bash      | {tool use 1} |                | {"command":"echo from-model"}             |                                                                                    |                                                                       |              | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse        | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo from-model"}             | {"interrupted":false,"structuredContent":[{"type":"text","text":"from-model\\n"}],"stdout":"from-model\\n","stderr":""} |                                                                       |              | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse         | first   | Read      | {tool use 2} |                | {"file_path":"{project dir}/missing.txt"} |                                                                                    |                                                                       |              | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   | Read      | {tool use 2} | {milliseconds} | {"file_path":"{project dir}/missing.txt"} |                                                                                    | ENOENT: no such file or directory, access '{project dir}/missing.txt' | false        | {project dir} |                 | failure   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @mcp
  Scenario: A child keeps its own identity after another session runs
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher |
      | before | PreToolUse  | *       |
      | after  | PostToolUse | *       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the append section of pi's system prompt holds pi-subagents' tag for the agent 'demo:runner' and the body ''
    Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply         | tool | arguments                   |
      |               | bash | {"command": "echo first"}   |
      | First done.   |      |                             |
      |               | bash | {"command": "echo sibling"} |
      | Sibling done. |      |                             |
      |               | bash | {"command": "echo again"}   |
      | Again done.   |      |                             |
    When the user prompts "run first" in pi's startup session, a pi-subagents background child of the agent "demo:sibling" prompts "run the sibling" beside it, and the user prompts "run again"
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | duration ms    | tool input                 | tool response                                                                   | agent type   | agent id | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Bash      | {tool use 1} |                | {"command":"echo first"}   |                                                                                 | demo:runner  | first    | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo first"}   | {"interrupted":false,"structuredContent":[{"type":"text","text":"first\\n"}],"stdout":"first\\n","stderr":""}   | demo:runner  | first    | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | second  | Bash      | {tool use 2} |                | {"command":"echo sibling"} |                                                                                 | demo:sibling | second   | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | second                 | second            | 1          | 1                         | {pi pid}   |
      | PostToolUse | second  | Bash      | {tool use 2} | {milliseconds} | {"command":"echo sibling"} | {"interrupted":false,"structuredContent":[{"type":"text","text":"sibling\\n"}],"stdout":"sibling\\n","stderr":""} | demo:sibling | second   | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | second                 | second            | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | Bash      | {tool use 3} |                | {"command":"echo again"}   |                                                                                 | demo:runner  | first    | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Bash      | {tool use 3} | {milliseconds} | {"command":"echo again"}   | {"interrupted":false,"structuredContent":[{"type":"text","text":"again\\n"}],"stdout":"again\\n","stderr":""}   | demo:runner  | first    | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @mcp
  Scenario Outline: Missing child metadata clears the previous identity
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher | form   | on reentry | output                                     |
      | start  | SessionStart |         |        |            |                                            |
      | before | PreToolUse   | *       |        |            |                                            |
      | after  | PostToolUse  | *       |        |            |                                            |
      | stop   | Stop         |         | script | allow      | {"decision":"block","reason":"keep going"} |
      | ending | SessionEnd   |         |        |            |                                            |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the replace section of pi's system prompt holds pi-subagents' tag for the agent 'demo:runner' and the body 'Run the tools.'
    Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child with its debug log on
    Given the scripted model plays these steps:
      | reply   | tool | arguments                  |
      |         | bash | {"command": "echo tagged"} |
      | Tagged. |      |                            |
      |         | bash | {"command": "echo bare"}   |
      | Bare.   |      |                            |
    When the user prompts "run tagged" in pi's startup session, the child's launch metadata becomes <metadata>, and the user prompts "run bare" in a new session
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | duration ms    | tool input                | tool response                                                                  | agent type  | agent id | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Bash      | {tool use 1} |                | {"command":"echo tagged"} |                                                                                | demo:runner | first    | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo tagged"} | {"interrupted":false,"structuredContent":[{"type":"text","text":"tagged\\n"}],"stdout":"tagged\\n","stderr":""} | demo:runner | first    | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | second  | Bash      | {tool use 2} |                | {"command":"echo bare"}   |                                                                                |             |          | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | second                 | second            | 1          | 1                         | {pi pid}   |
      | PostToolUse | second  | Bash      | {tool use 2} | {milliseconds} | {"command":"echo bare"}   | {"interrupted":false,"structuredContent":[{"type":"text","text":"bare\\n"}],"stdout":"bare\\n","stderr":""}   |             |          | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | second                 | second            | 1          | 1                         | {pi pid}   |
    Then pi's debug log holds these child hook identity diagnostics:
      | diagnostic                                                                                 |
      | [hooks] Child hook identity unavailable: companion launch metadata is missing or malformed |

    Examples:
      | metadata  |
      | missing   |
      | malformed |

  @mcp
  Scenario: A real background child runs its plugin tool hooks and completes
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name    | background | tools                       | tool calls         |
      | runner  | true       |                             | bash, failing read |
      | granted |            | mcp__plugin_demo_stub__echo | stub mcp tool      |
    Then pi-subagents ran the real children like this:
      | agent        | mode       | state    | runner process | session |
      | demo:runner  | background | complete | recorded       | first   |
      | demo:granted | background | complete | recorded       | second  |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event              | tool name                   | agent type   | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse         | Bash                        | demo:runner  | first    | session file of main | main                   |
      | main    | PostToolUse        | Bash                        | demo:runner  | first    | session file of main | main                   |
      | main    | PreToolUse         | Read                        | demo:runner  | first    | session file of main | main                   |
      | main    | PostToolUseFailure | Read                        | demo:runner  | first    | session file of main | main                   |
      | main    | PreToolUse         | mcp__plugin_demo_stub__echo | demo:granted | second   | session file of main | main                   |
      | main    | PostToolUse        | mcp__plugin_demo_stub__echo | demo:granted | second   | session file of main | main                   |
    Then the main session's hooks record these runs for its control prompt:
      | event            | tool name | child identity |
      | SessionStart     |           | none           |
      | UserPromptSubmit |           | none           |
      | PreToolUse       | Bash      | none           |
      | PostToolUse      | Bash      | none           |
      | Stop             |           | none           |
      | Stop             |           | none           |

  @mcp
  Scenario: A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name          | event         | matcher     | form   | on reentry | output                                                                                              | sleep |
      | start-context | SubagentStart | demo:runner | script |            | {"hookSpecificOutput":{"hookEventName":"SubagentStart","additionalContext":"Use the house style."}} |       |
      | start-other   | SubagentStart | demo:other  |        |            |                                                                                                     |       |
      | stop-check    | SubagentStop  | demo:runner | script | allow      | {"decision":"block","reason":"Add a summary line."}                                                 | 2     |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | tool calls |
      | runner | true       |       | bash       |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:runner | background | complete | recorded       | first   |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event         | tool name | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID | stop hook active | agent transcript path |
      | main    | SubagentStart |           | demo:runner | first    | session file of main | main                   |                  |                       |
      | main    | PreToolUse    | Bash      | demo:runner | first    | session file of main | main                   |                  |                       |
      | main    | PostToolUse   | Bash      | demo:runner | first    | session file of main | main                   |                  |                       |
      | main    | SubagentStop  |           | demo:runner | first    | session file of main | main                   | false            | session file of first |
      | main    | SubagentStop  |           | demo:runner | first    | session file of main | main                   | true             | session file of first |
    Then each real child's first request holds these user texts:
      | session | text                                                        |
      | first   | Task: [pg3-task-demo:runner]: run the tools.                |
      | first   | SubagentStart hook additional context: Use the house style. |
    Then each real child's last request holds these user texts:
      | session | text                                                        |
      | first   | Task: [pg3-task-demo:runner]: run the tools.                |
      | first   | SubagentStart hook additional context: Use the house style. |
      | first   | Stop hook feedback:\nAdd a summary line.                    |
    Then the main session's hooks record these runs for its control prompt:
      | event            | tool name | child identity |
      | SessionStart     |           | none           |
      | UserPromptSubmit |           | none           |
      | PreToolUse       | Bash      | none           |
      | PostToolUse      | Bash      | none           |
      | Stop             |           | none           |
      | Stop             |           | none           |

  @mcp
  Scenario: A real background child gets no text from a SubagentStart exit 2 or plain output, a SubagentStop exit 2 or bare block runs it once more, and a continue false ends it despite a block
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name        | event         | matcher     | form   | on reentry | output                                      | stderr              | exit code |
      | start-exit  | SubagentStart | demo:exiter | script |            |                                             | Start refused.      | 2         |
      | start-plain | SubagentStart | demo:bare   | script |            | Plain start text.                           |                     |           |
      | stop-exit   | SubagentStop  | demo:exiter | script | allow      |                                             | Add a summary line. | 2         |
      | stop-bare   | SubagentStop  | demo:bare   | script | allow      | {"decision":"block"}                        |                     |           |
      | stop-more   | SubagentStop  | demo:halter | script | allow      | {"decision":"block","reason":"Keep going."} |                     |           |
      | stop-halt   | SubagentStop  | demo:halter | script |            | {"continue":false,"stopReason":"Halted."}   |                     |           |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | tool calls |
      | exiter | true       |       | bash       |
      | bare   | true       |       | bash       |
      | halter | true       |       | bash       |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:exiter | background | complete | recorded       | first   |
      | demo:bare   | background | complete | recorded       | second  |
      | demo:halter | background | complete | recorded       | third   |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event         | tool name | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID | stop hook active | agent transcript path  |
      | main    | SubagentStart |           | demo:exiter | first    | session file of main | main                   |                  |                        |
      | main    | PreToolUse    | Bash      | demo:exiter | first    | session file of main | main                   |                  |                        |
      | main    | PostToolUse   | Bash      | demo:exiter | first    | session file of main | main                   |                  |                        |
      | main    | SubagentStop  |           | demo:exiter | first    | session file of main | main                   | false            | session file of first  |
      | main    | SubagentStop  |           | demo:exiter | first    | session file of main | main                   | true             | session file of first  |
      | main    | SubagentStart |           | demo:bare   | second   | session file of main | main                   |                  |                        |
      | main    | PreToolUse    | Bash      | demo:bare   | second   | session file of main | main                   |                  |                        |
      | main    | PostToolUse   | Bash      | demo:bare   | second   | session file of main | main                   |                  |                        |
      | main    | SubagentStop  |           | demo:bare   | second   | session file of main | main                   | false            | session file of second |
      | main    | SubagentStop  |           | demo:bare   | second   | session file of main | main                   | true             | session file of second |
      | main    | PreToolUse    | Bash      | demo:halter | third    | session file of main | main                   |                  |                        |
      | main    | PostToolUse   | Bash      | demo:halter | third    | session file of main | main                   |                  |                        |
      | main    | SubagentStop  |           | demo:halter | third    | session file of main | main                   | false            | session file of third  |
      | main    | SubagentStop  |           | demo:halter | third    | session file of main | main                   | false            | session file of third  |
    Then each real child's first request holds these user texts:
      | session | text                                         |
      | first   | Task: [pg3-task-demo:exiter]: run the tools. |
      | second  | Task: [pg3-task-demo:bare]: run the tools.   |
      | third   | Task: [pg3-task-demo:halter]: run the tools. |
    Then each real child's last request holds these user texts:
      | session | text                                                                         |
      | first   | Task: [pg3-task-demo:exiter]: run the tools.                                 |
      | first   | Stop hook feedback:\n[${CLAUDE_PLUGIN_ROOT}/hooks/stop-exit.sh]: Add a summary line. |
      | second  | Task: [pg3-task-demo:bare]: run the tools.                                   |
      | second  | Stop hook feedback:\nBlocked by hook                                         |
      | third   | Task: [pg3-task-demo:halter]: run the tools.                                 |

  @mcp
  Scenario: A real background child whose model call fails runs StopFailure with its identity and no SubagentStop
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name        | event         | matcher     | form | on reentry | output |
      | start-check | SubagentStart | demo:failer |      |            |        |
      | stop-check  | SubagentStop  | demo:failer |      |            |        |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | tool calls | final model call |
      | failer | true       |       | bash       | fails            |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state  | runner process | session |
      | demo:failer | background | failed | recorded       | first   |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event         | tool name | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | SubagentStart |           | demo:failer | first    | session file of main | main                   |
      | main    | PreToolUse    | Bash      | demo:failer | first    | session file of main | main                   |
      | main    | PostToolUse   | Bash      | demo:failer | first    | session file of main | main                   |
      | main    | StopFailure   |           | demo:failer | first    | session file of main | main                   |

  @mcp
  Scenario: A real child of an ordinary agent with an empty body runs in the background and hooks its tools with its own identity
    When pi-subagents, with its async-by-default setting unset, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name  | background | tools      | body | tool calls         |
      | plain |            | Bash, Read |      | bash, failing read |
    Then pi-subagents ran the real children like this:
      | agent      | mode       | state    | runner process | session |
      | demo:plain | background | complete | recorded       | first   |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event              | tool name | agent type | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse         | Bash      | demo:plain | first    | session file of main | main                   |
      | main    | PostToolUse        | Bash      | demo:plain | first    | session file of main | main                   |
      | main    | PreToolUse         | Read      | demo:plain | first    | session file of main | main                   |
      | main    | PostToolUseFailure | Read      | demo:plain | first    | session file of main | main                   |
    Then the main session's hooks record these runs for its control prompt:
      | event            | tool name | child identity |
      | SessionStart     |           | none           |
      | UserPromptSubmit |           | none           |
      | PreToolUse       | Bash      | none           |
      | PostToolUse      | Bash      | none           |
      | Stop             |           | none           |
      | Stop             |           | none           |

  @mcp
  Scenario: A real foreground child of an ordinary agent hooks its tools with its own identity, between its SubagentStart and its SubagentStop
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name        | event         | matcher    | form | on reentry | output |
      | child-start | SubagentStart | demo:plain |      |            |        |
      | child-stop  | SubagentStop  | demo:plain |      |            |        |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name  | background | tools      | tool calls         |
      | plain |            | Bash, Read | bash, failing read |
    Then pi-subagents ran the real children like this:
      | agent      | mode       | state | runner process | session |
      | demo:plain | foreground |       | none           | first   |
    Then the plugin's hooks record these runs in order:
      | session | event              | tool name | child identity |
      | startup | SessionEnd         |           | none           |
      | main    | SessionStart       |           | none           |
      | main    | UserPromptSubmit   |           | none           |
      | main    | PreToolUse         | Bash      | none           |
      | main    | PostToolUse        | Bash      | none           |
      | main    | Stop               |           | none           |
      | main    | Stop               |           | none           |
      | main    | UserPromptSubmit   |           | none           |
      | main    | PreToolUse         | Agent     | none           |
      | main    | SubagentStart      |           | named          |
      | main    | PreToolUse         | Bash      | named          |
      | main    | PostToolUse        | Bash      | named          |
      | main    | PreToolUse         | Read      | named          |
      | main    | PostToolUseFailure | Read      | named          |
      | main    | SubagentStop       |           | named          |
      | main    | PostToolUse        | Agent     | none           |
      | main    | Stop               |           | none           |
      | main    | Stop               |           | none           |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event              | tool name | agent type | agent id | transcript path      | CLAUDE_CODE_SESSION_ID | last assistant message | stop hook active | agent transcript path |
      | main    | SubagentStart      |           | demo:plain | first    | session file of main | main                   |                        |                  |                       |
      | main    | PreToolUse         | Bash      | demo:plain | first    | session file of main | main                   |                        |                  |                       |
      | main    | PostToolUse        | Bash      | demo:plain | first    | session file of main | main                   |                        |                  |                       |
      | main    | PreToolUse         | Read      | demo:plain | first    | session file of main | main                   |                        |                  |                       |
      | main    | PostToolUseFailure | Read      | demo:plain | first    | session file of main | main                   |                        |                  |                       |
      | main    | SubagentStop       |           | demo:plain | first    | session file of main | main                   | Done.                  | false            | session file of first |
    Then the subagent stop hook reads the launch prompt in the main transcript and the task in the child's transcript

  @mcp
  Scenario: A real foreground child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name          | event         | matcher     | form   | on reentry | output                                                                                              | sleep |
      | start-context | SubagentStart | demo:runner | script |            | {"hookSpecificOutput":{"hookEventName":"SubagentStart","additionalContext":"Use the house style."}} |       |
      | start-other   | SubagentStart | demo:other  |        |            |                                                                                                     |       |
      | stop-check    | SubagentStop  | demo:runner | script | allow      | {"decision":"block","reason":"Add a summary line."}                                                 | 2     |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | tool calls |
      | runner |            | Bash  | bash       |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state | runner process | session |
      | demo:runner | foreground |       | none           | first   |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event         | tool name | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID | stop hook active | agent transcript path |
      | main    | SubagentStart |           | demo:runner | first    | session file of main | main                   |                  |                       |
      | main    | PreToolUse    | Bash      | demo:runner | first    | session file of main | main                   |                  |                       |
      | main    | PostToolUse   | Bash      | demo:runner | first    | session file of main | main                   |                  |                       |
      | main    | SubagentStop  |           | demo:runner | first    | session file of main | main                   | false            | session file of first |
      | main    | SubagentStop  |           | demo:runner | first    | session file of main | main                   | true             | session file of first |
    Then each real child's first request holds these user texts:
      | session | text                                                        |
      | first   | Task: [pg3-task-demo:runner]: run the tools.                |
      | first   | SubagentStart hook additional context: Use the house style. |
    Then each real child's last request holds these user texts:
      | session | text                                                        |
      | first   | Task: [pg3-task-demo:runner]: run the tools.                |
      | first   | SubagentStart hook additional context: Use the house style. |
      | first   | Stop hook feedback:\nAdd a summary line.                    |
    Then the main session's hooks record these runs for its control prompt:
      | event            | tool name | child identity |
      | SessionStart     |           | none           |
      | UserPromptSubmit |           | none           |
      | PreToolUse       | Bash      | none           |
      | PostToolUse      | Bash      | none           |
      | Stop             |           | none           |
      | Stop             |           | none           |

  @mcp
  Scenario: A real foreground child whose model call fails runs SubagentStart, StopFailure, and PostToolUseFailure in order
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name        | event         | matcher     | form | on reentry | output |
      | child-start | SubagentStart | demo:failer |      |            |        |
      | child-stop  | SubagentStop  | demo:failer |      |            |        |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | tool calls | final model call |
      | failer |            | Bash  | bash       | fails            |
    Then pi-subagents ran the real children like this:
      | agent | mode       | state | runner process | session |
      |       | foreground |       | none           |         |
    Then the plugin's hooks record these runs in order:
      | session | event              | tool name | child identity |
      | startup | SessionEnd         |           | none           |
      | main    | SessionStart       |           | none           |
      | main    | UserPromptSubmit   |           | none           |
      | main    | PreToolUse         | Bash      | none           |
      | main    | PostToolUse        | Bash      | none           |
      | main    | Stop               |           | none           |
      | main    | Stop               |           | none           |
      | main    | UserPromptSubmit   |           | none           |
      | main    | PreToolUse         | Agent     | none           |
      | main    | SubagentStart      |           | named          |
      | main    | PreToolUse         | Bash      | named          |
      | main    | PostToolUse        | Bash      | named          |
      | main    | StopFailure        |           | named          |
      | main    | PostToolUseFailure | Agent     | none           |
      | main    | Stop               |           | none           |
      | main    | Stop               |           | none           |

  Scenario: Each in-process child of a foreground chain ends before the next step launches, and a failed child runs StopFailure
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name        | event         | matcher | form | on reentry | output |
      | child-start | SubagentStart |         |      |            |        |
      | child-stop  | SubagentStop  |         |      |            |        |
    When pi-subagents, with its async-by-default setting false, runs from a main pi session one foreground chain with a real child of each of these agents in turn, of a plugin whose hooks record every event and whose stop hook would send a main session back:
      | name  | background | tools | tool calls | final model call |
      | left  |            | Bash  | bash       | answers          |
      | right |            | Bash  | bash       | fails            |
    Then the plugin's runs of the events that launch, start, and end a child come in this order:
      | session | event         | tool name | agent type | agent id |
      | main    | PreToolUse    | Agent     |            |          |
      | main    | SubagentStart |           | demo:left  | first    |
      | main    | SubagentStop  |           | demo:left  | first    |
      | main    | PreToolUse    | Agent     |            |          |
      | main    | SubagentStart |           | demo:right | second   |
      | main    | StopFailure   |           | demo:right | second   |
    Then the plugin's hooks record these runs in any order:
      | session | event              | tool name | agent type | agent id |
      | startup | SessionEnd         |           |            |          |
      | main    | SessionStart       |           |            |          |
      | main    | UserPromptSubmit   |           |            |          |
      | main    | PreToolUse         | Bash      |            |          |
      | main    | PostToolUse        | Bash      |            |          |
      | main    | Stop               |           |            |          |
      | main    | Stop               |           |            |          |
      | main    | UserPromptSubmit   |           |            |          |
      | main    | PreToolUse         | subagent  |            |          |
      | main    | PreToolUse         | Agent     |            |          |
      | main    | SubagentStart      |           | demo:left  | first    |
      | main    | PreToolUse         | Bash      | demo:left  | first    |
      | main    | PostToolUse        | Bash      | demo:left  | first    |
      | main    | SubagentStop       |           | demo:left  | first    |
      | main    | PreToolUse         | Agent     |            |          |
      | main    | SubagentStart      |           | demo:right | second   |
      | main    | PreToolUse         | Bash      | demo:right | second   |
      | main    | PostToolUse        | Bash      | demo:right | second   |
      | main    | StopFailure        |           | demo:right | second   |
      | main    | PostToolUseFailure | subagent  |            |          |
      | main    | Stop               |           |            |          |
      | main    | Stop               |           |            |          |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event         | tool name | agent type | agent id | transcript path      | CLAUDE_CODE_SESSION_ID | last assistant message              | stop hook active | agent transcript path |
      | main    | SubagentStart |           | demo:left  | first    | session file of main | main                   |                                     |                  |                       |
      | main    | PreToolUse    | Bash      | demo:left  | first    | session file of main | main                   |                                     |                  |                       |
      | main    | PostToolUse   | Bash      | demo:left  | first    | session file of main | main                   |                                     |                  |                       |
      | main    | SubagentStop  |           | demo:left  | first    | session file of main | main                   | Done.                               | false            | session file of first |
      | main    | SubagentStart |           | demo:right | second   | session file of main | main                   |                                     |                  |                       |
      | main    | PreToolUse    | Bash      | demo:right | second   | session file of main | main                   |                                     |                  |                       |
      | main    | PostToolUse   | Bash      | demo:right | second   | session file of main | main                   |                                     |                  |                       |
      | main    | StopFailure   |           | demo:right | second   | session file of main | main                   | 400: {"message":"stub model error"} |                  |                       |

  Scenario: Each in-process child of a background workflow runs SubagentStart and then SubagentStop once
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name        | event         | matcher | form | on reentry | output |
      | child-start | SubagentStart |         |      |            |        |
      | child-stop  | SubagentStop  |         |      |            |        |
    When pi-subagents, with its async-by-default setting false, runs from a main pi session one background workflow with a real child of each of these agents of a plugin whose hooks record every event and whose stop hook would send a main session back:
      | name  | background | tools | tool calls |
      | left  |            | Bash  | bash       |
      | right |            | Bash  | bash       |
    Then the plugin's runs of the events that start and end each child come in this order for that child:
      | session | event         | agent type | agent id |
      | main    | SubagentStart | demo:left  | first    |
      | main    | SubagentStop  | demo:left  | first    |
      | main    | SubagentStart | demo:right | second   |
      | main    | SubagentStop  | demo:right | second   |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event         | tool name | agent type | agent id | transcript path      | CLAUDE_CODE_SESSION_ID | last assistant message | stop hook active | agent transcript path  |
      | main    | SubagentStart |           | demo:left  | first    | session file of main | main                   |                        |                  |                        |
      | main    | PreToolUse    | Bash      | demo:left  | first    | session file of main | main                   |                        |                  |                        |
      | main    | PostToolUse   | Bash      | demo:left  | first    | session file of main | main                   |                        |                  |                        |
      | main    | SubagentStop  |           | demo:left  | first    | session file of main | main                   | Done.                  | false            | session file of first  |
      | main    | SubagentStart |           | demo:right | second   | session file of main | main                   |                        |                  |                        |
      | main    | PreToolUse    | Bash      | demo:right | second   | session file of main | main                   |                        |                  |                        |
      | main    | PostToolUse   | Bash      | demo:right | second   | session file of main | main                   |                        |                  |                        |
      | main    | SubagentStop  |           | demo:right | second   | session file of main | main                   | Done.                  | false            | session file of second |

  Scenario: Each runner child of a foreground workflow runs its own SubagentStart and SubagentStop, and the main session runs neither
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name        | event         | matcher | form | on reentry | output |
      | child-start | SubagentStart |         |      |            |        |
      | child-stop  | SubagentStop  |         |      |            |        |
    When pi-subagents, with its async-by-default setting unset, runs from a main pi session one foreground workflow with a real child of each of these agents of a plugin whose hooks record every event and whose stop hook would send a main session back:
      | name  | background | tools | tool calls |
      | left  |            | Bash  | bash       |
      | right |            | Bash  | bash       |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event         | tool name | agent type | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | SubagentStart |           | demo:left  | first    | session file of main | main                   |
      | main    | PreToolUse    | Bash      | demo:left  | first    | session file of main | main                   |
      | main    | PostToolUse   | Bash      | demo:left  | first    | session file of main | main                   |
      | main    | SubagentStop  |           | demo:left  | first    | session file of main | main                   |
      | main    | SubagentStart |           | demo:right | second   | session file of main | main                   |
      | main    | PreToolUse    | Bash      | demo:right | second   | session file of main | main                   |
      | main    | PostToolUse   | Bash      | demo:right | second   | session file of main | main                   |
      | main    | SubagentStop  |           | demo:right | second   | session file of main | main                   |

  @mcp
  Scenario: A real background child started during the run of a skill cannot call a tool the skill limits, and one started after the run can
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | tool calls       | launching skill limits |
      | first  | true       | Write | write first.txt  | Write                  |
      | second | true       | Write | write second.txt |                        |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:first  | background | complete | recorded       | first   |
      | demo:second | background | complete | recorded       | second  |
    Then each real child's last request holds these tool results:
      | session | result                                                                                                  |
      | first   | Error: No such tool available: write. write is disabled for this session, in subagents as well as here. |
      | second  | Successfully wrote to second.txt                                                                        |
    Then the project of the real children holds these files:
      | name       |
      | second.txt |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event       | tool name | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse  | Write     | demo:second | second   | session file of main | main                   |
      | main    | PostToolUse | Write     | demo:second | second   | session file of main | main                   |

  @mcp
  Scenario: A background child receives its own prompt feedback and runs again
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name   | event        | matcher     | form | on reentry | output | type   | prompt                   |
      | record | SubagentStop | demo:runner |      |            |        |        |                          |
      | review | SubagentStop | demo:runner |      |            |        | prompt | [judge-child] $ARGUMENTS |
    When pi-subagents launches a real background child with these prompt hook replies:
      | reply                                  |
      | {"ok":false,"reason":"Add a summary."} |
      | {"ok":true,"reason":"Complete."}       |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:runner | background | complete | recorded       | first   |
    Then the child and its prompt hook make these calls:
      | model            | request      | stop hook active | feedback                                                        |
      | scripted         | child        |                  |                                                                 |
      | scripted         | child        |                  |                                                                 |
      | claude-haiku-5-5 | SubagentStop | false            |                                                                 |
      | scripted         | child        |                  | Stop hook feedback:\n[[judge-child] $ARGUMENTS]: Add a summary. |
      | claude-haiku-5-5 | SubagentStop | true             |                                                                 |

  @mcp
  Scenario: A foreground child receives its own prompt feedback and runs again
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name   | event        | matcher     | form | on reentry | output | type   | prompt                   |
      | record | SubagentStop | demo:runner |      |            |        |        |                          |
      | review | SubagentStop | demo:runner |      |            |        | prompt | [judge-child] $ARGUMENTS |
    When pi-subagents launches a real foreground child with these prompt hook replies:
      | reply                                  |
      | {"ok":false,"reason":"Add a summary."} |
      | {"ok":true,"reason":"Complete."}       |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state | runner process | session |
      | demo:runner | foreground |       | none           | first   |
    Then the child and its prompt hook make these calls:
      | model            | request      | stop hook active | feedback                                                        |
      | scripted         | child        |                  |                                                                 |
      | scripted         | child        |                  |                                                                 |
      | claude-haiku-5-5 | SubagentStop | false            |                                                                 |
      | scripted         | child        |                  | Stop hook feedback:\n[[judge-child] $ARGUMENTS]: Add a summary. |
      | claude-haiku-5-5 | SubagentStop | true             |                                                                 |

  @mcp
  Scenario: A child tool hook falls back to its own session model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type   | prompt           |
      | guard | PreToolUse | Bash    | prompt | Check $ARGUMENTS |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the append section of pi's system prompt holds pi-subagents' tag for the agent 'demo:runner' and the body ''
    Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply                             | tool | arguments                   |
      |                                   | bash | {"command":"touch blocked"} |
      | {"ok":false,"reason":"No files."} |      |                             |
    When the user prompts "create the file" in pi's startup session
    Then the child and its tool hook use only the child session model
    Then the prompt hook leaves this failed bash result "PreToolUse:Bash hook error: [Check $ARGUMENTS]: No files."
    Then the project has no file "blocked"

  Scenario: Concurrent companion children keep separate hook identities
    When a pi-subagents runner process starts these child sessions of a plugin whose hooks record every event at once, prompts them all at once twice, and starts them again as new sessions:
      | agent      | mode    | body                         | fork cache key | tool calls |
      | demo:alpha | append  |                              |                | bash       |
      | demo:beta  | replace | <active_agent name="spoof"/> | pg3-fork       | bash       |
    Then one runner process hosted these child sessions:
      | generation | agent      | session |
      | 1          | demo:alpha | first   |
      | 1          | demo:beta  | second  |
      | 2          | demo:alpha | third   |
      | 2          | demo:beta  | fourth  |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event       | tool name | agent type | agent id | transcript path | CLAUDE_CODE_SESSION_ID |
      | first   | PreToolUse  | Bash      | demo:alpha | first    |                 | first                  |
      | first   | PostToolUse | Bash      | demo:alpha | first    |                 | first                  |
      | first   | PreToolUse  | Bash      | demo:alpha | first    |                 | first                  |
      | first   | PostToolUse | Bash      | demo:alpha | first    |                 | first                  |
      | second  | PreToolUse  | Bash      | demo:beta  | second   |                 | second                 |
      | second  | PostToolUse | Bash      | demo:beta  | second   |                 | second                 |
      | second  | PreToolUse  | Bash      | demo:beta  | second   |                 | second                 |
      | second  | PostToolUse | Bash      | demo:beta  | second   |                 | second                 |
      | third   | PreToolUse  | Bash      | demo:alpha | third    |                 | third                  |
      | third   | PostToolUse | Bash      | demo:alpha | third    |                 | third                  |
      | third   | PreToolUse  | Bash      | demo:alpha | third    |                 | third                  |
      | third   | PostToolUse | Bash      | demo:alpha | third    |                 | third                  |
      | fourth  | PreToolUse  | Bash      | demo:beta  | fourth   |                 | fourth                 |
      | fourth  | PostToolUse | Bash      | demo:beta  | fourth   |                 | fourth                 |
      | fourth  | PreToolUse  | Bash      | demo:beta  | fourth   |                 | fourth                 |
      | fourth  | PostToolUse | Bash      | demo:beta  | fourth   |                 | fourth                 |
    Then the main session's hooks record these runs for its control prompt:
      | event            | tool name | child identity |
      | SessionStart     |           | none           |
      | UserPromptSubmit |           | none           |
      | PreToolUse       | Bash      | none           |
      | PostToolUse      | Bash      | none           |
      | Stop             |           | none           |
      | Stop             |           | none           |

  @adapter-only
  Scenario: A real background child whose agent disallows every MCP tool is offered none (D-RG17-08)
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server whose tools always load, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | disallowed tools | tool calls |
      | open   | true       |       |                  | bash       |
      | denied | true       |       | mcp__*           | bash       |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:open   | background | complete | recorded       | first   |
      | demo:denied | background | complete | recorded       | second  |
    Then each real child's first request offers mcp tools like this:
      | session | mcp tool |
      | first   | offered  |
      | second  | none     |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event       | tool name | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse  | Bash      | demo:open   | first    | session file of main | main                   |
      | main    | PostToolUse | Bash      | demo:open   | first    | session file of main | main                   |
      | main    | PreToolUse  | Bash      | demo:denied | second   | session file of main | main                   |
      | main    | PostToolUse | Bash      | demo:denied | second   | session file of main | main                   |

  @mcp
  Scenario: A real background child whose agent disallows every MCP tool loses the one that its tools list grants
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools                             | disallowed tools | tool calls |
      | open   | true       | Bash, mcp__plugin_demo_stub__echo |                  | bash       |
      | denied | true       | Bash, mcp__plugin_demo_stub__echo | mcp__*           | bash       |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:open   | background | complete | recorded       | first   |
      | demo:denied | background | complete | recorded       | second  |
    Then each real child's first request offers mcp tools like this:
      | session | mcp tool |
      | first   | offered  |
      | second  | none     |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event       | tool name | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse  | Bash      | demo:open   | first    | session file of main | main                   |
      | main    | PostToolUse | Bash      | demo:open   | first    | session file of main | main                   |
      | main    | PreToolUse  | Bash      | demo:denied | second   | session file of main | main                   |
      | main    | PostToolUse | Bash      | demo:denied | second   | session file of main | main                   |

  @adapter-only
  Scenario: A background child of an agent that grants a whole server calls the tool of a server that runs without an entry (D-PO5-04, OPTSEC-04)
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server whose argument names the saved secret "core-7", whose hooks record every event and whose stop hook would send a main session back:
      | name    | background | tools                       | tool calls           |
      | granted | true       | read, mcp__plugin_demo_stub | stub mcp server tool |
    Then pi-subagents ran the real children like this:
      | agent        | mode       | state    | runner process | session |
      | demo:granted | background | complete | recorded       | first   |
    Then each real child's last request holds these tool results:
      | session | result   |
      | first   | echo:pg3 |
    Then the stub mcp server of the real children's plugin has received these tool calls:
      | tool | arguments      |
      | echo | {"text":"pg3"} |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event       | tool name                   | agent type   | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse  | mcp__plugin_demo_stub__echo | demo:granted | first    | session file of main | main                   |
      | main    | PostToolUse | mcp__plugin_demo_stub__echo | demo:granted | first    | session file of main | main                   |

  @adapter-only
  Scenario: A hook that denies a tool stops a background child of an agent that grants the whole server, which runs without an entry (D-PO5-04, OPTSEC-04)
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name  | event      | matcher                     | form   | on reentry | output                                                                                                                 |
      | guard | PreToolUse | mcp__plugin_demo_stub__echo | script |            | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no echo"}} |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server whose argument names the saved secret "core-7", whose hooks record every event and whose stop hook would send a main session back:
      | name    | background | tools                       | tool calls           |
      | guarded | true       | read, mcp__plugin_demo_stub | stub mcp server tool |
    Then pi-subagents ran the real children like this:
      | agent        | mode       | state    | runner process | session |
      | demo:guarded | background | complete | recorded       | first   |
    Then each real child's last request holds these tool results:
      | session | result                                                     |
      | first   | PreToolUse:mcp__plugin_demo_stub__echo hook error: no echo |
    Then the stub mcp server of the real children's plugin has received these tool calls:
      | tool | arguments |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event      | tool name                   | agent type   | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse | mcp__plugin_demo_stub__echo | demo:guarded | first    | session file of main | main                   |
      | main    | PreToolUse | mcp__plugin_demo_stub__echo | demo:guarded | first    | session file of main | main                   |

  @adapter-only
  Scenario: A background child of an agent without a tools list does not get the tool it disallows of a server that runs without an entry (D-PO5-04, D-PG7-12)
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server whose argument names the saved secret "core-7", whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | disallowed tools            | tool calls                     |
      | denied | true       |       | mcp__plugin_demo_stub__echo | unoffered stub mcp server tool |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:denied | background | complete | recorded       | first   |
    Then each real child's last request holds these tool results:
      | session | result                                |
      | first   | Tool mcp__plugin_demo_stub_ not found |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event | tool name | agent type | agent id | transcript path | CLAUDE_CODE_SESSION_ID |

  @adapter-only
  Scenario: A hook that denies a tool stops a background child that calls it through the mcp tool by its own name, when its agent disallows the tool and leaves another tool of a server that runs without an entry (D-PO5-04)
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name  | event      | matcher                     | form   | on reentry | output                                                                                                                 |
      | guard | PreToolUse | mcp__plugin_demo_stub__echo | script |            | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no echo"}} |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server that also has the tool "other" and whose argument names the saved secret "core-7", whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | disallowed tools            | tool calls            |
      | denied | true       |       | mcp__plugin_demo_stub__echo | stub tool through mcp |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:denied | background | complete | recorded       | first   |
    Then each real child's last request holds these tool results:
      | session | result                                                     |
      | first   | PreToolUse:mcp__plugin_demo_stub__echo hook error: no echo |
    Then the stub mcp server of the real children's plugin has received these tool calls:
      | tool | arguments |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event      | tool name                   | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse | mcp__plugin_demo_stub__echo | demo:denied | first    | session file of main | main                   |
      | main    | PreToolUse | mcp__plugin_demo_stub__echo | demo:denied | first    | session file of main | main                   |

  @mcp
  Scenario: A real background child whose SubagentStop hook adds additionalContext runs once more with that context
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name         | event        | matcher     | form   | on reentry | output                                                                                        |
      | stop-context | SubagentStop | demo:runner | script | allow      | {"hookSpecificOutput":{"hookEventName":"SubagentStop","additionalContext":"Name the files."}} |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name   | background | tools | tool calls |
      | runner | true       |       | bash       |
    Then pi-subagents ran the real children like this:
      | agent       | mode       | state    | runner process | session |
      | demo:runner | background | complete | recorded       | first   |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event        | tool name | agent type  | agent id | transcript path      | CLAUDE_CODE_SESSION_ID | stop hook active | agent transcript path |
      | main    | PreToolUse   | Bash      | demo:runner | first    | session file of main | main                   |                  |                       |
      | main    | PostToolUse  | Bash      | demo:runner | first    | session file of main | main                   |                  |                       |
      | main    | SubagentStop |           | demo:runner | first    | session file of main | main                   | false            | session file of first |
      | main    | SubagentStop |           | demo:runner | first    | session file of main | main                   | true             | session file of first |
    Then each real child's last request holds these user texts:
      | session | text                                                  |
      | first   | Task: [pg3-task-demo:runner]: run the tools.          |
      | first   | SubagentStop hook additional context: Name the files. |
    Then the main session's hooks record these runs for its control prompt:
      | event            | tool name | child identity |
      | SessionStart     |           | none           |
      | UserPromptSubmit |           | none           |
      | PreToolUse       | Bash      | none           |
      | PostToolUse      | Bash      | none           |
      | Stop             |           | none           |
      | Stop             |           | none           |

  @mcp
  Scenario: A SubagentStop hook that answers continue false ends a real foreground child despite a block, and the main session goes on
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name      | event        | matcher    | form   | on reentry | output                                      |
      | stop-more | SubagentStop | demo:plain | script | allow      | {"decision":"block","reason":"Keep going."} |
      | stop-halt | SubagentStop | demo:plain | script |            | {"continue":false,"stopReason":"Halted."}   |
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name  | background | tools | tool calls |
      | plain |            | Bash  | bash       |
    Then pi-subagents ran the real children like this:
      | agent      | mode       | state | runner process | session |
      | demo:plain | foreground |       | none           | first   |
    Then the plugin's hooks record these runs in order:
      | session | event            | tool name | child identity |
      | startup | SessionEnd       |           | none           |
      | main    | SessionStart     |           | none           |
      | main    | UserPromptSubmit |           | none           |
      | main    | PreToolUse       | Bash      | none           |
      | main    | PostToolUse      | Bash      | none           |
      | main    | Stop             |           | none           |
      | main    | Stop             |           | none           |
      | main    | UserPromptSubmit |           | none           |
      | main    | PreToolUse       | Agent     | none           |
      | main    | PreToolUse       | Bash      | named          |
      | main    | PostToolUse      | Bash      | named          |
      | main    | SubagentStop     |           | named          |
      | main    | SubagentStop     |           | named          |
      | main    | PostToolUse      | Agent     | none           |
      | main    | Stop             |           | none           |
      | main    | Stop             |           | none           |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event        | tool name | agent type | agent id | transcript path      | CLAUDE_CODE_SESSION_ID | stop hook active | agent transcript path |
      | main    | PreToolUse   | Bash      | demo:plain | first    | session file of main | main                   |                  |                       |
      | main    | PostToolUse  | Bash      | demo:plain | first    | session file of main | main                   |                  |                       |
      | main    | SubagentStop |           | demo:plain | first    | session file of main | main                   | false            | session file of first |
      | main    | SubagentStop |           | demo:plain | first    | session file of main | main                   | false            | session file of first |

  @mcp
  Scenario: A plugin checks tool calls in the waiting child of a background agent
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name   | event              | matcher | form   | on reentry | output                                                                                                                       |
      | guard  | PreToolUse         | Bash    | script |            | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"No child Bash"}} |
      | passed | PostToolUse        | Write   | script |            | {"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"Check the notes."}}                                |
      | failed | PostToolUseFailure | Read    | script |            | {"hookSpecificOutput":{"hookEventName":"PostToolUseFailure","additionalContext":"Ask for the file."}}                        |
    When a background agent asks a waiting subagent to run bash, write notes and read a missing file
    Then the waiting subagent receives the tool error "PreToolUse:Bash hook error: No child Bash"
    Then the waiting subagent receives these user texts on its last request:
      | text                                                               |
      | Task: [pg3-task-worker]: run the tools.                            |
      | PostToolUse:Write hook additional context: Check the notes.        |
      | PostToolUseFailure:Read hook additional context: Ask for the file. |
