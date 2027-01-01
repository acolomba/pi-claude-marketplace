Feature: Hook MCP tool names

  A hook of a bridged plugin sees a plugin MCP tool under Claude Code's name,
  whichever MCP implementation serves it. A scripted model, the hooks' stub MCP
  servers, and hooks that record each run stand in for real ones.
  pi-mcp-adapter shortens a tool name over 64 characters. A hook that names
  the full name still runs and receives it.

  @mcp
  Scenario: Hooks on a plugin MCP tool match it and see it under Claude Code's name
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher                                 | if                                      |
      | literal | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo |                                         |
      | prefix  | PreToolUse  | mcp__plugin_hook-demo_stub-server__.*   |                                         |
      | folded  | PreToolUse  | mcp__plugin_hook_demo_stub_server__echo |                                         |
      | iffed   | PreToolUse  | *                                       | mcp__plugin_hook-demo_stub-server__echo |
      | server  | PreToolUse  | *                                       | mcp__plugin_hook-demo_stub-server       |
      | all     | PreToolUse  | *                                       | mcp__plugin_hook-demo_stub-server__*    |
      | any     | PreToolUse  | *                                       | mcp__*                                  |
      | part    | PreToolUse  | *                                       | mcp__plugin_hook-demo_stub-server__e*   |
      | after   | PostToolUse | mcp__plugin_hook-demo_stub-server__echo |                                         |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub-server" of the plugin "hook-demo" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input      | tool response                                                                                                         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | literal   | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | prefix    | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | iffed     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @mcp
  Scenario: A hook of a plugin MCP tool receives the server's name and source
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher                                 |
      | before | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo |
      | after  | PostToolUse | mcp__plugin_hook-demo_stub-server__echo |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub-server" of the plugin "hook-demo" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input      | tool response                                                                                                         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @mcp
  Scenario: A hook of a project-scope plugin's MCP tool receives the server's name and source
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher                                 |
      | before | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo |
      | after  | PostToolUse | mcp__plugin_hook-demo_stub-server__echo |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope project", which did not fail
    Given the project holds a pi settings file
    Given the mcp implementation allows the project's plugin mcp servers
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input      | tool response                                                                                                         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                              | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @builtin-only
  Scenario: A hook of an MCP tool of a plugin that autoapply installs during the load receives the server's name and source (D-PG6-07, D-MB-10)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher                                 |
      | before | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo |
      | after  | PostToolUse | mcp__plugin_hook-demo_stub-server__echo |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given a config in scope user and layer local, with this text:
      """
      { "autoapply": true }
      """
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin    | enabled |
      | fixtures    | hook-demo |         |
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input      | tool response                                                                                                         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: A successful adapter tool with a 64-character hash-tail name runs its server-prefix hook (D-PG1-08)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name     | event       | matcher                                                    |
      | prefixed | PostToolUse | mcp__plugin_demo_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx__.* |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" for its hooks with tool "deadbeef"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" of the plugin "demo"
    Given the scripted model calls the tool "deadbeef" of the hooks' stub mcp server "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" of the plugin "demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                                                        | tool use id  | duration ms    | mcp server                                                                     | tool input      | tool response                                                                                                                 | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUse | first   | mcp__plugin_demo_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx__deadbeef | {tool use 1} | {milliseconds} | {"name":"plugin:demo:xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"deadbeef:ping"}],"structuredContent":{"content":[{"type":"text","text":"deadbeef:ping"}]}} | {project dir} |                 | prefixed  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: Hooks on a plugin MCP tool that pi-mcp-adapter shortened run by its full Claude Code name and receive that name (PG-MCP-02, D-PG1-08)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name                                          | version |
      | hook-proxy-shaped-tool-names-of-a-long-plugin | 1.0.0   |
    Given the published plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher                                                                       | if                                                                           |
      | literal | PreToolUse  | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo   |                                                                              |
      | any     | PreToolUse  | *                                                                             |                                                                              |
      | iffed   | PreToolUse  | *                                                                             | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo  |
      | prefix  | PreToolUse  | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__.*     |                                                                              |
      | after   | PostToolUse | *                                                                             |                                                                              |
    Given the published plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-proxy-shaped-tool-names-of-a-long-plugin@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-proxy-shaped-tool-names-of-a-long-plugin"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                                                                   | tool use id  | duration ms    | mcp server                                                                                    | tool input      | tool response                                                                                                         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                                                                 | CLAUDE_PLUGIN_DATA                                                                            | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | literal   | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | any       | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | iffed     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | prefix    | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: A failed call of a plugin MCP tool that pi-mcp-adapter shortened runs the PostToolUseFailure hooks that name its full Claude Code name (PG-MCP-02, D-PG1-08)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name                                          | version |
      | hook-proxy-shaped-tool-names-of-a-long-plugin | 1.0.0   |
    Given the published plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name     | event              | matcher                                                                     |
      | failure  | PostToolUseFailure | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo |
      | any      | PostToolUseFailure | *                                                                           |
      | prefixed | PostToolUseFailure | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__.*   |
      | after    | PostToolUse        | *                                                                           |
    Given the published plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks, whose tool calls fail
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-proxy-shaped-tool-names-of-a-long-plugin@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-proxy-shaped-tool-names-of-a-long-plugin"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event              | session | tool name                                                                   | tool use id  | duration ms    | mcp server                                                                                    | tool input      | error            | is interrupt | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                                                                 | CLAUDE_PLUGIN_DATA                                                                            | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUseFailure | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} | Error: echo:ping | false        | {project dir} |                 | failure   | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} | Error: echo:ping | false        | {project dir} |                 | any       | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} | Error: echo:ping | false        | {project dir} |                 | prefixed  | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: With no hook that names the tool, a PreToolUse hook on every tool sees the name pi-mcp-adapter shortened, and a hook on the server its full Claude Code name (PG-MCP-02, D-PG1-08, D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name                                          | version |
      | hook-proxy-shaped-tool-names-of-a-long-plugin | 1.0.0   |
    Given the published plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name            | event       | matcher                                                                     |
      | before          | PreToolUse  | *                                                                           |
      | prefixed-before | PreToolUse  | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__.*   |
      | after           | PostToolUse | *                                                                           |
      | prefixed-after  | PostToolUse | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__.*   |
    Given the published plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-proxy-shaped-tool-names-of-a-long-plugin@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-proxy-shaped-tool-names-of-a-long-plugin"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                                                                   | tool use id  | duration ms    | mcp server                                                                                    | tool input      | tool response                                                                                                         | cwd           | transcript path | arguments      | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                                                                 | CLAUDE_PLUGIN_DATA                                                                            | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3            | {tool use 1} |                |                                                                                               | {"text":"ping"} |                                                                                                                       | {project dir} |                 | before         | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | prefixed-before | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | after          | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | prefixed-after | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: With no hook that names the tool, PostToolUseFailure hooks see the full Claude Code name of a tool that pi-mcp-adapter shortened (PG-MCP-02, D-PG1-08, D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name                                          | version |
      | hook-proxy-shaped-tool-names-of-a-long-plugin | 1.0.0   |
    Given the published plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name     | event              | matcher                                                                   |
      | any      | PostToolUseFailure | *                                                                         |
      | prefixed | PostToolUseFailure | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__.* |
    Given the published plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks, whose tool calls fail
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-proxy-shaped-tool-names-of-a-long-plugin@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-proxy-shaped-tool-names-of-a-long-plugin"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-proxy-shaped-tool-names-of-a-long-plugin" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event              | session | tool name                                                                   | tool use id  | duration ms    | mcp server                                                                                    | tool input      | error            | is interrupt | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                                                                 | CLAUDE_PLUGIN_DATA                                                                            | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUseFailure | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} | Error: echo:ping | false        | {project dir} |                 | any       | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   | mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server","source":"plugin"} | {"text":"ping"} | Error: echo:ping | false        | {project dir} |                 | prefixed  | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-proxy-shaped-tool-names-of-a-long-plugin | {agent dir}/pi-claude-marketplace/data/fixtures/hook-proxy-shaped-tool-names-of-a-long-plugin | first                  | first             | 1          | 1                         | {pi pid}   |

  @builtin-only
  Scenario: A hook on a built-in tool matches the server as Pi registered it and sees the tool segment folded (MHK-01, D-MB-08)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event      | matcher                     |
      | claude-name | PreToolUse | mcp__echo-server__echo-text |
      | folded-tool | PreToolUse | mcp__echo-server__echo_text |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user"
    Given pi's mcp.json configures the server "echo-server" with the hooks' stub mcp tool "echo-text"
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool                        | arguments        |
      |       | mcp__echo_server__echo_text | {"text": "ping"} |
      | Done. |                             |                  |
    When the user prompts "call the echo tool"
    Then the hooks record these runs in any order:
      | event      | session | tool name                   | tool use id  | tool input      | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | mcp server                             |
      | PreToolUse | first   | mcp__echo-server__echo_text | {tool use 1} | {"text":"ping"} | {project dir} |                 | claude-name | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | {"name":"echo-server","source":"user"} |
      | PreToolUse | first   | mcp__echo-server__echo_text | {tool use 1} | {"text":"ping"} | {project dir} |                 | folded-tool | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | {"name":"echo-server","source":"user"} |

  @mcp
  Scenario: A hook's notice on a plugin MCP tool names the tool as Claude Code does
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher                                 | form   | output                               |
      | notice | PreToolUse | mcp__plugin_hook-demo_stub-server__echo | script | {"systemMessage":"checked the stub"} |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub-server" of the plugin "hook-demo" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks show the user these messages:
      | severity | text                                                                      |
      | info     | PreToolUse:mcp__plugin_hook-demo_stub-server__echo says: checked the stub |

  @mcp
  Scenario: Hooks on a tool of a server whose arguments name a secret match it and see it under Claude Code's name (D-PO5-04, OPTSEC-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher                                 | if                                      |
      | literal | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo |                                         |
      | prefix  | PreToolUse  | mcp__plugin_hook-demo_stub-server__.*   |                                         |
      | folded  | PreToolUse  | mcp__plugin_hook_demo_stub_server__echo |                                         |
      | iffed   | PreToolUse  | *                                       | mcp__plugin_hook-demo_stub-server__echo |
      | after   | PostToolUse | mcp__plugin_hook-demo_stub-server__echo |                                         |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure hook-demo@fixtures token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input      | tool response                                                                                                         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | literal   | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | prefix    | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | iffed     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: A call through the own proxy tool of a server that runs without an entry runs each hook once, under Claude Code's name (D-PO5-04, D-CF5-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher                                 | if                                      |
      | literal | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo |                                         |
      | pattern | PreToolUse  | mcp__.*                                 |                                         |
      | every   | PreToolUse  | *                                       |                                         |
      | iffed   | PreToolUse  | *                                       | mcp__plugin_hook-demo_stub-server__echo |
      | other   | PreToolUse  | mcp__plugin_hook-demo_stub-server__ech  |                                         |
      | after   | PostToolUse | mcp__plugin_hook-demo_stub-server__echo |                                         |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                               | arguments                              |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"echo","args":{"text":"ping"}} |
      | Done. |                                    |                                        |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input      | tool response                                                                                                         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | literal   | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | pattern   | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} |                                                                                                                       | {project dir} |                 | iffed     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"echo:ping"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: A hook that denies a tool of a server that runs without an entry stops each spelling of it while pi-mcp-adapter calls the server inside the proxy (D-PO5-04, D-CF5-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                 | form   | output                                                                                                                 |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__echo | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no echo"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "MCP_DIRECT_TOOLS" set to "__none__"
    Given pi-mcp-adapter has given pi the proxy tool "mcp__plugin_hook_demo_stub_server_"
    Given the scripted model plays these steps:
      | reply | tool                               | arguments                                                                        |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"echo","args":{"text":"1"}}                                              |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"mcp__plugin_hook-demo_stub-server__echo","args":{"text":"2"}}           |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"plugin_hook-demo_stub-server__echo","args":{"text":"3"}}                |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"mcp__plugin_hook_demo_stub_server__echo","args":{"text":"4"}}           |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"plugin_5f_hook_2d_demo_5f_stub_2d_server_5f__echo","args":{"text":"5"}} |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"echo","action":"search","args":{"text":"6"}}                            |
      | Done. |                                    |                                                                                  |
    When the user prompts "call the stub"
    Then the model call 7 receives these messages:
      | role        | text                                                                                                                          |
      | user        | call the stub                                                                                                                 |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server_ {"tool":"echo","args":{"text":"1"}}                                              |
      | tool result | mcp__plugin_hook_demo_stub_server_ failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo             |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server_ {"tool":"mcp__plugin_hook-demo_stub-server__echo","args":{"text":"2"}}           |
      | tool result | mcp__plugin_hook_demo_stub_server_ failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo             |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server_ {"tool":"plugin_hook-demo_stub-server__echo","args":{"text":"3"}}                |
      | tool result | mcp__plugin_hook_demo_stub_server_ failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo             |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server_ {"tool":"mcp__plugin_hook_demo_stub_server__echo","args":{"text":"4"}}           |
      | tool result | mcp__plugin_hook_demo_stub_server_ failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo             |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server_ {"tool":"plugin_5f_hook_2d_demo_5f_stub_2d_server_5f__echo","args":{"text":"5"}} |
      | tool result | mcp__plugin_hook_demo_stub_server_ failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo             |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server_ {"tool":"echo","action":"search","args":{"text":"6"}}                            |
      | tool result | mcp__plugin_hook_demo_stub_server_ failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo             |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received no tool call

  @adapter-only
  Scenario: Hooks change the input and the result of a call that pi-mcp-adapter makes inside the own proxy of a server that runs without an entry (D-PO5-04, D-CF5-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher                                 | form   | output                                                                                                                 | type     | server                       | tool | input                          |
      | rewrite | PreToolUse  | mcp__plugin_hook-demo_stub-server__ec.* | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"text":"from-hook"}}} |          |                              |      |                                |
      | ask     | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo |        |                                                                                                                        | mcp_tool | plugin:hook-demo:stub-server | echo | {"text":"before ${tool_name}"} |
      | change  | PostToolUse | mcp__.*                                 | script | {"hookSpecificOutput":{"hookEventName":"PostToolUse","updatedToolOutput":[{"type":"text","text":"changed"}]}}          |          |                              |      |                                |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "MCP_DIRECT_TOOLS" set to "__none__"
    Given pi-mcp-adapter has given pi the proxy tool "mcp__plugin_hook_demo_stub_server_"
    Given the scripted model plays these steps:
      | reply | tool                               | arguments                              |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"echo","args":{"text":"ping"}} |
      | Done. |                                    |                                        |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                |
      | user        | call the stub                                                                       |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server_ {"tool":"echo","args":{"text":"ping"}} |
      | tool result | mcp__plugin_hook_demo_stub_server_ returned: changed                                |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received these tool calls:
      | tool | arguments                                                 |
      | echo | {"text":"before mcp__plugin_hook-demo_stub-server__echo"} |
      | echo | {"text":"from-hook"}                                      |

  @adapter-only
  Scenario: A hook that denies a tool of a server that runs without an entry stops each call of it through the mcp tool while pi-mcp-adapter keeps its tools frozen (D-PO5-04, D-CF5-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                 | form   | output                                                                                                                 |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__echo | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no echo"}} |
    Given the user has written the mcp-adapter.json file of the user scope with this text:
      """
      { "settings": { "freezeDirectTools": true }, "mcpServers": {} }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                    |
      |       | mcp  | {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":{"text":"1"}} |
      |       | mcp  | {"tool":"mcp__plugin_hook-demo_stub-server__echo","args":"{\"text\":\"2\"}"} |
      |       | mcp  | {"tool":"plugin_hook_demo_stub_server__echo","args":{"text":"3"}}            |
      |       | mcp  | {"tool":"echo","args":{"text":"4"}}                                          |
      | Done. |      |                                                                              |
    When the user prompts "call the stub"
    Then the model call 5 receives these messages:
      | role        | text                                                                                       |
      | user        | call the stub                                                                              |
      | assistant   | tool call mcp {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":{"text":"1"}} |
      | tool result | mcp failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo         |
      | assistant   | tool call mcp {"tool":"mcp__plugin_hook-demo_stub-server__echo","args":"{\"text\":\"2\"}"} |
      | tool result | mcp failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo         |
      | assistant   | tool call mcp {"tool":"plugin_hook_demo_stub_server__echo","args":{"text":"3"}}            |
      | tool result | mcp failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo         |
      | assistant   | tool call mcp {"tool":"echo","args":{"text":"4"}}                                          |
      | tool result | mcp failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: no echo         |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received no tool call

  @adapter-only
  Scenario: Hooks change the input and the result of a call through the mcp tool that names a server without an entry while pi-mcp-adapter keeps its tools frozen, and the same call without the server is stopped (D-PO5-04, D-CF5-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher                                 | form   | output                                                                                                                 |
      | rewrite | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"text":"from-hook"}}} |
      | change  | PostToolUse | mcp__.*                                 | script | {"hookSpecificOutput":{"hookEventName":"PostToolUse","updatedToolOutput":[{"type":"text","text":"changed"}]}}          |
    Given the user has written the mcp-adapter.json file of the user scope with this text:
      """
      { "settings": { "freezeDirectTools": true }, "mcpServers": {} }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                             |
      |       | mcp  | {"tool":"echo","args":"{\"text\":\"ping\"}"}                                          |
      |       | mcp  | {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":"{\"text\":\"ping\"}"} |
      | Done. |      |                                                                                       |
    When the user prompts "call the stub"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                       |
      | user        | call the stub                                                                                                                                                                              |
      | assistant   | tool call mcp {"tool":"echo","args":"{\"text\":\"ping\"}"}                                                                                                                                 |
      | tool result | mcp failed: PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: it changes the input of a tool of one server, and this call names no server. Call the tool again with `server`. |
      | assistant   | tool call mcp {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":"{\"text\":\"ping\"}"}                                                                                        |
      | tool result | mcp returned: changed                                                                                                                                                                      |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received these tool calls:
      | tool | arguments            |
      | echo | {"text":"from-hook"} |

  @adapter-only
  Scenario: A call through the mcp tool that pi-mcp-adapter hands to pi as a tool of a server without an entry runs each hook once (D-PO5-04, D-CF5-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher |
      | every | PreToolUse  | *       |
      | after | PostToolUse | *       |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                |
      |       | mcp  | {"tool":"echo","args":{"text":"one"}}                                    |
      |       | mcp  | {"tool":"mcp__plugin_hook-demo_stub-server__echo","args":{"text":"two"}} |
      | Done. |      |                                                                          |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input     | tool response                                                                                                       | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} |                                                                                                                     | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}],"structuredContent":{"content":[{"type":"text","text":"echo:one"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 2} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"two"} |                                                                                                                     | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 2} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"two"} | {"content":[{"type":"text","text":"echo:two"}],"structuredContent":{"content":[{"type":"text","text":"echo:two"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: A call through the mcp tool to a server with an entry runs each hook once, under that server, beside a server without an entry while pi-mcp-adapter keeps its tools frozen (D-CF5-12, D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo"}}, "file-server": {"stub": {"plugin": "hook-demo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher |
      | every | PreToolUse  | *       |
      | after | PostToolUse | *       |
    Given the user has written the mcp-adapter.json file of the user scope with this text:
      """
      { "settings": { "freezeDirectTools": true }, "mcpServers": {} }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                      |
      |       | mcp  | {"tool":"mcp__plugin_hook-demo_file-server__echo","args":{"text":"one"}}       |
      |       | mcp  | {"tool":"echo","server":"plugin_hook-demo_file-server_","args":{"text":"two"}} |
      | Done. |      |                                                                                |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input     | tool response                                                                                                       | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PreToolUse  | first   | mcp__plugin_hook-demo_file-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:file-server","source":"plugin"} | {"text":"one"} |                                                                                                                     | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUse | first   | mcp__plugin_hook-demo_file-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:file-server","source":"plugin"} | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}],"structuredContent":{"content":[{"type":"text","text":"echo:one"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse  | first   | mcp__plugin_hook-demo_file-server__echo | {tool use 2} |                | {"name":"plugin:hook-demo:file-server","source":"plugin"} | {"text":"two"} |                                                                                                                     | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUse | first   | mcp__plugin_hook-demo_file-server__echo | {tool use 2} | {milliseconds} | {"name":"plugin:hook-demo:file-server","source":"plugin"} | {"text":"two"} | {"content":[{"type":"text","text":"echo:two"}],"structuredContent":{"content":[{"type":"text","text":"echo:two"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: A hook reads the - in the name of a tool that a call through a proxy tool asks for on a server without an entry (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "delete-repo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | every | PreToolUse | *       |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                               | arguments                                                                       |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"delete-repo","args":{"text":"one"}}                                    |
      |       | mcp                                | {"tool":"mcp__plugin_hook-demo_stub-server__delete-repo","args":{"text":"two"}} |
      | Done. |                                    |                                                                                 |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event      | session | tool name                                      | tool use id  | mcp server                                                | tool input     | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PreToolUse | first   | mcp__plugin_hook-demo_stub-server__delete-repo | {tool use 1} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse | first   | mcp__plugin_hook-demo_stub-server__delete-repo | {tool use 2} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"two"} | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: A hook whose pattern names a tool, and no hook for built-in tools, stops a call that spells the tool with a name that pi-mcp-adapter cut (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name                  | version |
      | kubernetes-operations | 1.0.0   |
    Given the published plugin "kubernetes-operations" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "kubernetes-operations",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "kubernetes-operations" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"kubernetes-cluster-admin": {"stub": {"plugin": "${user_config.token}/kubernetes-operations", "tool": "delete_namespace"}}}}
      """
    Given the published plugin "kubernetes-operations" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher            | form   | output                                                                                                                    |
      | builtin | PreToolUse | ^(Bash\|Write)$    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no shell"}}   |
      | guard   | PreToolUse | mcp__.*__delete_.* | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no deletes"}} |
    Given the user has written the mcp-adapter.json file of the user scope with this text:
      """
      { "settings": { "freezeDirectTools": true }, "mcpServers": {} }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install kubernetes-operations@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                         |
      |       | mcp  | {"tool":"mcp__plugin_kubernetes-operations_kubernetes-cluster-ad_b5359fe7","args":{"text":"one"}} |
      | Done. |      |                                                                                                   |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                               |
      | user        | call the stub                                                                                                      |
      | assistant   | tool call mcp {"tool":"mcp__plugin_kubernetes-operations_kubernetes-cluster-ad_b5359fe7","args":{"text":"one"}}    |
      | tool result | mcp failed: PreToolUse:mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__b5359fe7 hook error: no deletes |
    Then the hooks' stub mcp server "kubernetes-cluster-admin" of the plugin "core-7/kubernetes-operations" has received no tool call

  @adapter-only
  Scenario: A hook for every tool runs once for each server without an entry on a call through the mcp tool that names no server (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "stub-server": { "stub": { "plugin": "${user_config.token}/hook-demo" } },
          "other-server": { "stub": { "plugin": "${user_config.token}/hook-demo", "tool": "reverse" } }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher |
      | every | PreToolUse  | *       |
      | after | PostToolUse | *       |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the mcp implementation has listed the tools of the stub mcp server "other-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                             |
      |       | mcp  | {"tool":"echo","args":{"text":"one"}} |
      | Done. |      |                                       |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                                | tool use id  | duration ms    | mcp server                                                 | tool input     | tool response                                                                                                       | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo  | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"}  | {"text":"one"} |                                                                                                                     | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PreToolUse  | first   | mcp__plugin_hook-demo_other-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:other-server","source":"plugin"} | {"text":"one"} |                                                                                                                     | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo  | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"}  | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}],"structuredContent":{"content":[{"type":"text","text":"echo:one"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: A hook for every tool changes the input and adds its context once for a call through the mcp tool that can reach two servers without an entry (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "stub-server": { "stub": { "plugin": "${user_config.token}/hook-demo", "tool": "reverse" } },
          "other-server": { "stub": { "plugin": "${user_config.token}/hook-demo" } }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file "hooks/tag.mjs" with this text:
      """
      import { readFileSync } from "node:fs";

      const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
      const hookSpecificOutput = {
        hookEventName: "PreToolUse",
        updatedInput: { ...input, text: `[tag] ${input.text}` },
        additionalContext: "be brief",
      };
      console.log(JSON.stringify({ hookSpecificOutput }));
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PreToolUse": [
            { "matcher": "*", "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/tag.mjs\"" }] }
          ]
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the mcp implementation has listed the tools of the stub mcp server "other-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                             |
      |       | mcp  | {"tool":"echo","args":{"text":"one"}} |
      | Done. |      |                                       |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                 |
      | user        | call the stub                                                                        |
      | assistant   | tool call mcp {"tool":"echo","args":{"text":"one"}}                                  |
      | tool result | mcp returned: echo:[tag] one                                                         |
      | user        | PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook additional context: be brief |
    Then the hooks' stub mcp server "other-server" of the plugin "core-7/hook-demo" has received these tool calls:
      | tool | arguments            |
      | echo | {"text":"[tag] one"} |

  @adapter-only
  Scenario: A hook for every tool changes the input and adds its context once for a call through the mcp tool that reaches a server with an entry beside a server without one (D-PO5-04, D-CF5-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "stub-server": { "stub": { "plugin": "${user_config.token}/hook-demo", "tool": "reverse" } },
          "other-server": { "stub": { "plugin": "hook-demo" } }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file "hooks/tag.mjs" with this text:
      """
      import { readFileSync } from "node:fs";

      const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
      const hookSpecificOutput = {
        hookEventName: "PreToolUse",
        updatedInput: { ...input, text: `[tag] ${input.text}` },
        additionalContext: "be brief",
      };
      console.log(JSON.stringify({ hookSpecificOutput }));
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PreToolUse": [
            { "matcher": "*", "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/tag.mjs\"" }] }
          ]
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the mcp implementation has listed the tools of the stub mcp server "other-server" of the plugin "hook-demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                             |
      |       | mcp  | {"tool":"echo","args":{"text":"one"}} |
      | Done. |      |                                       |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                 |
      | user        | call the stub                                                                        |
      | assistant   | tool call mcp {"tool":"echo","args":{"text":"one"}}                                  |
      | tool result | mcp returned: echo:[tag] one                                                         |
      | user        | PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook additional context: be brief |
    Then the hooks' stub mcp server "other-server" of the plugin "hook-demo" has received these tool calls:
      | tool | arguments            |
      | echo | {"text":"[tag] one"} |

  @adapter-only
  Scenario: A hook whose pattern names a tool with a - stops a direct call of the tool on a server without an entry (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "delete-repo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                                     | form   | exit code | stderr     |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__(delete-repo\|drop-repo) | script | 2         | no deletes |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and the tool allowlist "mcp,tool_search"
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                                            | arguments                                                             |
      |       | tool_search                                     | {"query":"mcp__plugin_hook_demo_stub_server___delete_repo","limit":1} |
      |       | mcp__plugin_hook_demo_stub_server___delete_repo | {"text":"one"}                                                        |
      | Done. |                                                 |                                                                       |
    When the user prompts "call the stub"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                             |
      | user        | call the stub                                                                                                                                                                    |
      | assistant   | tool call tool_search {"query":"mcp__plugin_hook_demo_stub_server___delete_repo","limit":1}                                                                                      |
      | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_hook_demo_stub_server___delete_repo: Echoes the text it is given.                    |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server___delete_repo {"text":"one"}                                                                                                         |
      | tool result | mcp__plugin_hook_demo_stub_server___delete_repo failed: PreToolUse:mcp__plugin_hook-demo_stub-server__delete_repo hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no deletes |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received no tool call

  @builtin-only
  Scenario: A hook whose pattern names a built-in tool with a - stops its call (MHK-01, D-P5-05)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                 | form   | exit code | stderr  |
      | guard | PreToolUse | mcp__echo-server__(echo-text\|echo-all) | script | 2         | no echo |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user"
    Given pi's mcp.json configures the server "echo-server" with the hooks' stub mcp tool "echo-text"
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool                        | arguments        |
      |       | mcp__echo_server__echo_text | {"text": "ping"} |
      | Done. |                             |                  |
    When the user prompts "call the echo tool"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                   |
      | user        | call the echo tool                                                                                                                     |
      | assistant   | tool call mcp__echo_server__echo_text {"text":"ping"}                                                                                  |
      | tool result | mcp__echo_server__echo_text failed: PreToolUse:mcp__echo-server__echo_text hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no echo |

  @builtin-only
  Scenario: A hook whose pattern leaves out the built-in tools that start with get_ lets such a tool run (MHK-01, D-P5-05)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                      | form   | exit code | stderr    |
      | guard | PreToolUse | mcp__reader__(?!get_).* | script | 2         | read only |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user"
    Given pi's mcp.json configures the server "reader" with the hooks' stub mcp tool "get_text"
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool                  | arguments        |
      |       | mcp__reader__get_text | {"text": "ping"} |
      | Done. |                       |                  |
    When the user prompts "call the read tool"
    Then the model call 2 receives these messages:
      | role        | text                                            |
      | user        | call the read tool                              |
      | assistant   | tool call mcp__reader__get_text {"text":"ping"} |
      | tool result | mcp__reader__get_text returned: get_text:ping   |

  @mcp
  Scenario: An if condition with the full name of a plugin MCP tool selects the calls of that tool only
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event      | matcher | if                                       |
      | tool       | PreToolUse | *       | mcp__plugin_hook-demo_stub-server__echo  |
      | other-tool | PreToolUse | *       | mcp__plugin_hook-demo_stub-server__greet |
      | server-key | PreToolUse | *       | mcp__stub-server__echo                   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub-server" of the plugin "hook-demo" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs:
      | event      | session | tool name                               | tool use id  | mcp server                                                | tool input      | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {project dir} |                 | tool      | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @mcp
  Scenario: A matcher that names only an MCP server selects none of the server's tools
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event      | matcher                               |
      | server     | PreToolUse | mcp__plugin_hook-demo_stub-server     |
      | every-tool | PreToolUse | mcp__plugin_hook-demo_stub-server__.* |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --partial", which did not fail
    Given a stand-in registers the stub mcp server "stub-server" of the plugin "hook-demo" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs:
      | event      | session | tool name                               | tool use id  | mcp server                                                | tool input      | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {project dir} |                 | every-tool | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @mcp
  Scenario: A hook reads the server under the name of the plugin.json
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher                             |
      | before | PreToolUse | mcp__plugin_tools_stub-server__echo |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name": "tools", "version": "1.0.0"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "tools"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub-server" of the plugin "tools" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "tools"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub-server" of the plugin "tools" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event      | session | tool name                           | tool use id  | mcp server                                            | tool input      | cwd           | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | transcript path |
      | PreToolUse | first   | mcp__plugin_tools_stub-server__echo | {tool use 1} | {"name":"plugin:tools:stub-server","source":"plugin"} | {"text":"ping"} | {project dir} | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |                 |
