Feature: MCP server agent grants

  A plugin agent whose tools list grants a plugin MCP tool reaches it through
  pi-subagents and the active MCP implementation. The grant names
  pi-mcp-adapter's server key or Pi's built-in server name, by the
  implementation active when the agent is staged (MGRT-01); after a switch,
  the next session rewrites it (D-MB-03). A foreground agent granted an
  adapter tool starts but lacks that tool; built-in MCP refuses it before
  the child starts (D-CF6-10). An adapter agent's disallowed long tool uses
  the name pi-mcp-adapter registers (PG-MCP-02, D-PG1-10). A
  pi-subagents background child changes no grant and no installation state
  (MGRT-02); a Pi started with the marker pi-subagents sets in its runner plays
  that child, and a later Pi without the marker and with no MCP shows what the
  child left. A stdio stub server, the built-in stand-in, a scripted model, and
  a local marketplace stand in.

  @adapter-only
  Scenario: An agent that disallows a plugin tool with a long name excludes it under the name pi-mcp-adapter gives it (PG-MCP-02, D-PG1-10)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "a-server-whose-name-runs-well-past-the-limit"
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description                  | tools | disallowedTools                                                        | body                           |
      | runner.md | runner | Excludes the long MCP tool. |       | mcp__plugin_demo_a-server-whose-name-runs-well-past-the-limit__echo | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                      |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                                                           |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                                                           |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                                                                         |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Excludes the long MCP tool.\naliases pi-claude-marketplace-demo-runner\nexcluded tools mcp__plugin_demo_a-server-whose-name-runs-well-past-the_a4df039c\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nasync true\nsystem prompt:\nCall the tools the task names. |

  @adapter-only
  Scenario: An agent that grants a plugin MCP server and disallows one of its tools lists the grant and the excluded tool under pi-mcp-adapter (PG-AGENT-09, D-PG7-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description                       | tools                          | disallowedTools             | body                           |
      | runner.md | runner | Uses the server but not its echo. | mcp__plugin_demo_stub__*, Read | mcp__plugin_demo_stub__echo | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given pi-subagents hides its builtin agents
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments               |
      |                        | subagent_agents | {"agent":"demo:runner"} |
      | The agents are listed. |                 |                         |
    When the user prompts "List the agents."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                           |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                                                                                                                               |
      | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                                                                              |
      | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Uses the server but not its echo.\naliases pi-claude-marketplace-demo-runner\ntools read, mcp:plugin_demo_stub_\nexcluded tools mcp__plugin_demo_stub__echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-runner.md" with this text:
      """
      ---
      name: demo:runner
      description: Uses the server but not its echo.
      aliases: pi-claude-marketplace-demo-runner
      tools: mcp:plugin_demo_stub_,read
      excludeTools: mcp__plugin_demo_stub__echo
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: false
      async: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: runner
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/runner.md
        droppedFields: []
        droppedTools: []
        warnings:
          - "tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before pi-mcp-adapter has cached the server's tools still fails"
      ---

      Call the tools the task names.
      """

  @builtin-only
  Scenario: An agent that grants a plugin MCP server and disallows one of its tools lists the grant and the excluded tool under Pi's built-in MCP (PG-AGENT-09, D-PG7-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description                       | tools                          | disallowedTools             | body                           |
      | runner.md | runner | Uses the server but not its echo. | mcp__plugin_demo_stub__*, Read | mcp__plugin_demo_stub__echo | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given pi-subagents hides its builtin agents
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments               |
      |                        | subagent_agents | {"agent":"demo:runner"} |
      | The agents are listed. |                 |                         |
    When the user prompts "List the agents."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                          |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                                                                                                                              |
      | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                                                                             |
      | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Uses the server but not its echo.\naliases pi-claude-marketplace-demo-runner\ntools read, mcp:plugin_demo_stub\nexcluded tools mcp__plugin_demo_stub__echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-runner.md" with this text:
      """
      ---
      name: demo:runner
      description: Uses the server but not its echo.
      aliases: pi-claude-marketplace-demo-runner
      tools: mcp:plugin_demo_stub,read
      excludeTools: mcp__plugin_demo_stub__echo
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: false
      async: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: runner
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/runner.md
        droppedFields: []
        droppedTools: []
        warnings:
          - "tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before Pi's built-in MCP has listed the server's tools still fails"
      ---

      Call the tools the task names.
      """

  @adapter-only
  Scenario: Installing a plugin in a pi session stages its agent with pi-mcp-adapter's mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                               |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub_/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @builtin-only
  Scenario: Installing a plugin in a pi session stages its agent with Pi's built-in mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                              |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @adapter-only
  Scenario: Updating a plugin in a pi session restages its agent with pi-mcp-adapter's mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the user has run "/claude:plugin update demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                               |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub_/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @builtin-only
  Scenario: Updating a plugin in a pi session restages its agent with Pi's built-in mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given a stand-in registers the stub mcp server "stub" of the plugin "demo" with pi's built-in mcp
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the user has run "/claude:plugin update demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                              |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @adapter-only
  Scenario: An apply that moves a plugin to its catalog version restages its agent with pi-mcp-adapter's mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the user has run "/claude:plugin apply --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                               |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub_/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @builtin-only
  Scenario: An apply that moves a plugin to its catalog version restages its agent with Pi's built-in mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given a stand-in registers the stub mcp server "stub" of the plugin "demo" with pi's built-in mcp
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the user has run "/claude:plugin apply --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                              |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @adapter-only
  Scenario: Reinstalling a plugin in a pi session restages its agent with pi-mcp-adapter's mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                               |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub_/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @builtin-only
  Scenario: Reinstalling a plugin in a pi session restages its agent with Pi's built-in mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub" of the plugin "demo" with pi's built-in mcp
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                              |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @adapter-only
  Scenario: Enabling a disabled plugin in a pi session restages its agent with pi-mcp-adapter's mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin enable demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                               |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub_/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @builtin-only
  Scenario: Enabling a disabled plugin in a pi session restages its agent with Pi's built-in mcp grant (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub" of the plugin "demo" with pi's built-in mcp
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin enable demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                              |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @adapter-only
  Scenario: A foreground run of an agent granted a plugin MCP tool starts without the adapter tool (D-CF6-10)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-subagents   |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                               |
      |       | subagent | {"agent":"demo:runner","task":"say ping","async":false} |
      | Done. |          |                                                         |
    When the user prompts "ask the runner to say ping"
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | ask the runner to say ping                                                 |
      | 2    | user        | ask the runner to say ping                                                 |
      | 2    | assistant   | tool call subagent {"agent":"demo:runner","task":"say ping","async":false} |
      | 2    | tool result | subagent failed: error naming mcp__plugin_demo_stub__echo                  |
    Then the stub mcp server "stub" of the plugin "demo" receives these messages:
      | kind         | method                    | params                                                                                                                                                                  |
      | request      | initialize                | {"protocolVersion":"2025-11-25","capabilities":{"sampling":{},"roots":{},"elicitation":{"form":{}}},"clientInfo":{"name":"pi-mcp-plugin_demo_stub_","version":"1.0.0"}} |
      | notification | notifications/initialized |                                                                                                                                                                         |
      | request      | tools/list                |                                                                                                                                                                         |

  @builtin-only
  Scenario: A foreground run of an agent granted a plugin MCP tool is refused before the child runs, under Pi's built-in MCP (D-CF6-10)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub" of the plugin "demo" with pi's built-in mcp
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                               |
      |       | subagent | {"agent":"demo:runner","task":"say ping","async":false} |
      | Done. |          |                                                         |
    When the user prompts "ask the runner to say ping"
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | ask the runner to say ping                                                 |
      | 2    | user        | ask the runner to say ping                                                 |
      | 2    | assistant   | tool call subagent {"agent":"demo:runner","task":"say ping","async":false} |
      | 2    | tool result | subagent failed: error naming plugin_demo_stub                             |

  @adapter-only
  Scenario: A foreground agent without a tools list runs without the plugin's MCP tools (D-CF6-10)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" with no mcp tools
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-subagents   |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                               |
      |       | subagent | {"agent":"demo:helper","task":"say ping","async":false} |
      | pong  |          |                                                         |
      | Done. |          |                                                         |
    When the user prompts "ask the helper to say ping"
    Then the model calls are offered these marketplace tools:
      | call | tools                                                         |
      | 1    | pi_claude_marketplace_list, pi_claude_marketplace_plugin_list |
      | 2    |                                                               |
      | 3    | pi_claude_marketplace_list, pi_claude_marketplace_plugin_list |
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | ask the helper to say ping                                                 |
      | 2    | user        | task say ping                                                              |
      | 3    | user        | ask the helper to say ping                                                 |
      | 3    | assistant   | tool call subagent {"agent":"demo:helper","task":"say ping","async":false} |
      | 3    | tool result | subagent returned: pong                                                    |
    Then the stub mcp server "stub" of the plugin "demo" receives these messages:
      | kind         | method                    | params                                                                                                                                                                  |
      | request      | initialize                | {"protocolVersion":"2025-11-25","capabilities":{"sampling":{},"roots":{},"elicitation":{"form":{}}},"clientInfo":{"name":"pi-mcp-plugin_demo_stub_","version":"1.0.0"}} |
      | notification | notifications/initialized |                                                                                                                                                                         |
      | request      | tools/list                |                                                                                                                                                                         |

  @adapter-only
  Scenario: Installing an agent granted a plugin MCP tool stages it to run in the background (D-CF6-10)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-subagents | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-runner.md" with this text:
      """
      ---
      name: demo:runner
      description: Calls the tools the task names.
      aliases: pi-claude-marketplace-demo-runner
      tools: mcp:plugin_demo_stub_/echo
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: false
      async: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: runner
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/runner.md
        droppedFields: []
        droppedTools: []
        warnings:
          - "tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before pi-mcp-adapter has cached the server's tools still fails"
      ---

      Call the tools the task names.
      """

  Scenario: A pi-subagents background child with autoapply on installs nothing (MGRT-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given a config in scope project and layer base, with this text:
      """
      { "autoapply": true }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    Given pi runs with the scripted model and pi-subagents as a pi-subagents background child
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status       | reasons | scope   |
      | fixtures         | project           | demo@fixtures | demo | will install |         | project |
    Then the project scope has no installed plugins

  @own-implementation
  Scenario: A new session after a switch to Pi's built-in MCP gives an agent the built-in grant and keeps an agent without one (MGRT-01, D-MB-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description                  | tools | body                           |
      | helper.md | helper | Reads the files it is given. | Read  | Read the files the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user's pi settings turn off pi's built-in mcp
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply                 | tool            | arguments               |
      |                       | subagent_agents | {"agent":"demo:runner"} |
      |                       | subagent_agents | {"agent":"demo:helper"} |
      | The agents are shown. |                 |                         |
    When the user restarts pi with pi's built-in mcp turned on
    Then the session reports no results
    When the user prompts "show the agents"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | show the agents                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | user        | show the agents                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                              |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |
      | 3    | user        | show the agents                                                                                                                                                                                                                                                                                                                                                                |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                              |
      | 3    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:helper"}                                                                                                                                                                                                                                                                                                                              |
      | 3    | tool result | subagent_agents returned: agent demo:helper\npath {agent dir}/agents/pi-claude-marketplace-demo-helper.md\ndescription Reads the files it is given.\naliases pi-claude-marketplace-demo-helper\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nRead the files the task names.                                     |

  @own-implementation
  Scenario: A new session after a switch to Pi's built-in MCP leaves the agents of a project scope of another generation as they are (GEN-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the project scope
    Given the user's pi settings turn off pi's built-in mcp
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    When the user restarts pi with pi's built-in mcp turned on
    Then the session reports these results:
      | kind                     | severity | needs reload | scope   | found                  |
      | state-generation-skipped | warning  | false        | project | {newer schema version} |
    Then the files of the project scope are unchanged

  @own-implementation
  Scenario: A session with no mcp implementation keeps the grant an agent holds (MGRT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user restarts pi with no mcp
    Then the session reports no results
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                              |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @own-implementation
  Scenario: A pi-subagents background child leaves an agent's grant in the form it holds (MGRT-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and pi-subagents as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user restarts pi with no mcp
    Then the session reports no results
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                               |
      | 2    | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-demo-runner\ntools mcp:plugin_demo_stub_/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @mcp
  Scenario: An MCP implementation switch swaps an agent's grant and keeps its stored warnings
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the installed mcp agent holds an mcp warning for the other implementation
    When the user restarts pi twice with this profile's mcp implementation
    Then the session reports no results
    Then the installed mcp agent and index contain the complete switched grant and warnings

  @mcp
  Scenario: An agent whose index row holds no grant forms keeps its file and row at a switch (RMV-05)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the installed mcp agent holds an mcp warning without implementation metadata
    When the user restarts pi twice with built-in mcp
    Then the session reports no results
    Then the installed mcp agent file and index remain byte identical

  @mcp
  Scenario: A user's agent edit survives an MCP implementation switch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the installed mcp agent holds an mcp warning for the other implementation
    Given the user has edited one byte of the installed mcp agent
    When the user restarts pi twice with this profile's mcp implementation
    Then the session reports no results
    Then the installed mcp agent file and index remain byte identical

  @mcp
  Scenario: An agent that disallows every MCP tool keeps its other tools
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description              | tools                             | disallowedTools | body                           |
      | reader.md | reader | Reads files.             | Read, mcp__plugin_demo_stub__echo | mcp__*          | Read the files the task names. |
      | runner.md | runner | Uses every tool but MCP. |                                   | mcp__*          | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given pi-subagents hides its builtin agents
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply                     | tool            | arguments               |
      |                           | subagent_agents | {"agent":"demo:reader"} |
      |                           | subagent_agents | {"agent":"demo:runner"} |
      | The agents are described. |                 |                         |
    When the user prompts "Describe the agents."
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-reader.md" with this text:
      """
      ---
      name: demo:reader
      description: Reads files.
      aliases: pi-claude-marketplace-demo-reader
      tools: read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: reader
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/reader.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Read the files the task names.
      """
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-runner.md" with this text:
      """
      ---
      name: demo:runner
      description: Uses every tool but MCP.
      aliases: pi-claude-marketplace-demo-runner
      excludeTools: mcp,mcp__*
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: runner
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/runner.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Call the tools the task names.
      """
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                                  |
      | user        | Describe the agents.                                                                                                                                                                                                                                                                                                                                  |
      | assistant   | tool call subagent_agents {"agent":"demo:reader"}                                                                                                                                                                                                                                                                                                     |
      | tool result | subagent_agents returned: agent demo:reader\npath {agent dir}/agents/pi-claude-marketplace-demo-reader.md\ndescription Reads files.\naliases pi-claude-marketplace-demo-reader\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nRead the files the task names.                            |
      | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                     |
      | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Uses every tool but MCP.\naliases pi-claude-marketplace-demo-runner\nexcluded tools mcp, mcp__*\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nCall the tools the task names. |

  @adapter-only
  Scenario: An agent is granted a tool under the name of the plugin.json, with pi-mcp-adapter's grant
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name": "tools", "version": "1.0.0"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"stub": {"stub": {"plugin": "tools"}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_tools_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"tools:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"tools:runner"}                                                                                                                                                                                                                                                                                                                               |
      | 2    | tool result | subagent_agents returned: agent tools:runner\npath {agent dir}/agents/pi-claude-marketplace-tools-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-tools-runner\ntools mcp:plugin_tools_stub_/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |

  @builtin-only
  Scenario: An agent is granted a tool under the name of the plugin.json, with Pi's built-in grant
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name": "tools", "version": "1.0.0"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"stub": {"stub": {"plugin": "tools"}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_tools_stub__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"tools:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "show the runner"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | show the runner                                                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"tools:runner"}                                                                                                                                                                                                                                                                                                                               |
      | 2    | tool result | subagent_agents returned: agent tools:runner\npath {agent dir}/agents/pi-claude-marketplace-tools-runner.md\ndescription Calls the tools the task names.\naliases pi-claude-marketplace-tools-runner\ntools mcp:plugin_tools_stub/echo\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nasync true\nsystem prompt:\nCall the tools the task names. |
