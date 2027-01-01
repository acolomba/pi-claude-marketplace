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
  Scenario: A background agent can use its own server through the gateway when it denies another plugin's server (PAGT-04)
    When the background agent of "demo" denies "mcp__plugin_other_stub" and calls "other" and "demo" through the mcp gateway
    Then the agent gets these gateway results and only the "demo" server receives a call:
      | result                              |
      | Error: No such tool available: echo |
      | echo:demo                           |

  Scenario Outline: An agent without a tools list excludes a whole denied server under <implementation>
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description      | background | disallowedTools | body             |
      | runner.md | runner | Denies one host. | true       | <deny>          | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply               | tool            | arguments               |
      |                     | subagent_agents | {"agent":"demo:runner"} |
      | The agent is shown. |                 |                         |
    When the user prompts "Show the agent."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                               |
      | user        | Show the agent.                                                                                                                                                                                                                                                                                                                                    |
      | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                  |
      | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Denies one host.\naliases pi-claude-marketplace-demo-runner\nexcluded tools <excluded>\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nasync true\nsystem prompt:\n<marker>Answer the task. |

    @adapter-only
    Examples:
      | implementation | deny                     | excluded                                         | marker                                                                  |
      | pi-mcp-adapter | mcp__plugin_demo_stub    | mcp__plugin_demo_stub__*, mcp__plugin_demo_stub_ | <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-runner -->\n |
      | pi-mcp-adapter | mcp__plugin_demo_stub__* | mcp__plugin_demo_stub__*, mcp__plugin_demo_stub_ | <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-runner -->\n |
      | pi-mcp-adapter | mcp__srv                 | mcp__srv_*, mcp__srv, srv_*                      | <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-runner -->\n |
      | pi-mcp-adapter | mcp__srv, mcp__*         | srv_*, mcp, mcp__*                               |                                                                         |
      | pi-mcp-adapter | mcp__*, mcp__srv         | mcp, mcp__*, srv_*                               |                                                                         |

    @builtin-only
    Examples:
      | implementation    | deny                     | excluded                 | marker                                                                  |
      | Pi's built-in MCP | mcp__plugin_demo_stub    | mcp__plugin_demo_stub__* | <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-runner -->\n |
      | Pi's built-in MCP | mcp__plugin_demo_stub__* | mcp__plugin_demo_stub__* | <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-runner -->\n |
      | Pi's built-in MCP | mcp__srv                 | mcp__srv__*              | <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-runner -->\n |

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
      inheritGlobalContext: true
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
      inheritGlobalContext: true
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
      inheritGlobalContext: true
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
      inheritGlobalContext: true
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
      inheritGlobalContext: true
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

  @adapter-only
  Scenario: An agent that disallows a tool of a server whose arguments name an option excludes the tool under each name that pi-mcp-adapter can give it (D-PO5-04, D-PG7-12)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description                   | tools | disallowedTools               | body                           |
      | runner.md | runner | Uses every tool but the echo. |       | mcp__plugin_demo_tagged__echo | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given pi-subagents hides its builtin agents
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply                   | tool            | arguments               |
      |                         | subagent_agents | {"agent":"demo:runner"} |
      | The agent is described. |                 |                         |
    When the user prompts "Describe the agent."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
      | user        | Describe the agent.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
      | assistant   | tool call subagent_agents {"agent":"demo:runner"}                                                                                                                                                                                                                                                                                                                                                                                                                                           |
      | tool result | subagent_agents returned: agent demo:runner\npath {agent dir}/agents/pi-claude-marketplace-demo-runner.md\ndescription Uses every tool but the echo.\naliases pi-claude-marketplace-demo-runner\nexcluded tools mcp__plugin_demo_tagged__echo, mcp__plugin_demo_tagged___echo, mcp__plugin_demo_tagged___echo_71cd7e1b, mcp__plugin_demo_tagged_\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nasync true\nsystem prompt:\nCall the tools the task names. |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-runner.md" with this text:
      """
      ---
      name: demo:runner
      description: Uses every tool but the echo.
      aliases: pi-claude-marketplace-demo-runner
      excludeTools: mcp__plugin_demo_tagged__echo,mcp__plugin_demo_tagged___echo,mcp__plugin_demo_tagged___echo_71cd7e1b,mcp__plugin_demo_tagged_
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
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

  @adapter-only
  Scenario: An install names the agent that gets no single tool of a server that runs without an entry, and info keeps saying so (D-PO5-04, OPTSEC-04)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description     | tools                               | body                           |
      | runner.md | runner | Calls the echo. | Read, mcp__plugin_demo_tagged__echo | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                      |
      | cascade            | info     | true         |                                                                                                                                                                                              |
      | mcp-config-notices | warning  | false        | [{"kind":"agent-grant-left-out","scope":"user","plugin":"demo","server":"plugin_demo_tagged_","agent":"demo:runner","serverTool":"mcp__plugin_demo_tagged_","tools":["echo"],"starts":true}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-runner.md" with this text:
      """
      ---
      name: demo:runner
      description: Calls the echo.
      aliases: pi-claude-marketplace-demo-runner
      tools: read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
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
          - "the agent does not get these tools of the server \"plugin_demo_tagged_\": echo. The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server. To give the agent all of them, name mcp__plugin_demo_tagged_ in the tools of a pi-subagents agent override."
      ---

      Call the tools the task names.
      """
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user runs "/claude:plugin info demo@fixtures --scope user"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                                                                                                                                                                                                                  |
      | marketplace details autoupdate | false                                                                                                                                                                                                                                                                                                                                                                        |
      | marketplace name               | fixtures                                                                                                                                                                                                                                                                                                                                                                     |
      | marketplace scope              | user                                                                                                                                                                                                                                                                                                                                                                         |
      | needs reload                   | false                                                                                                                                                                                                                                                                                                                                                                        |
      | plugin components agents       | pi-claude-marketplace-demo-runner                                                                                                                                                                                                                                                                                                                                            |
      | plugin components mcp          | [{"name":"plugin:demo:tagged","registeredName":"plugin_demo_tagged_","status":"connected"}]                                                                                                                                                                                                                                                                                  |
      | plugin components resolved     | true                                                                                                                                                                                                                                                                                                                                                                         |
      | plugin components skills       | demo-skill                                                                                                                                                                                                                                                                                                                                                                   |
      | plugin id                      | demo@fixtures                                                                                                                                                                                                                                                                                                                                                                |
      | plugin name                    | demo                                                                                                                                                                                                                                                                                                                                                                         |
      | plugin notes                   | agent "demo:runner" does not get these tools of the server "plugin_demo_tagged_": echo. The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server. To give the agent all of them, name mcp__plugin_demo_tagged_ in the tools of a pi-subagents agent override. |
      | plugin options                 | [{"key":"token","title":"Token","required":false,"sensitive":true,"state":"set"}]                                                                                                                                                                                                                                                                                            |
      | plugin reasons                 |                                                                                                                                                                                                                                                                                                                                                                              |
      | plugin requires                | [{"companion":"mcp","missing":false},{"companion":"pi-subagents","missing":false}]                                                                                                                                                                                                                                                                                           |
      | plugin scope                   | user                                                                                                                                                                                                                                                                                                                                                                         |
      | plugin status                  | installed                                                                                                                                                                                                                                                                                                                                                                    |
      | plugin version                 | 1.0.0                                                                                                                                                                                                                                                                                                                                                                        |
      | severity                       | info                                                                                                                                                                                                                                                                                                                                                                         |

  @adapter-only
  Scenario: An agent that grants a whole server and disallows one of its tools loses the grant, and the install says so (D-PO5-04)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description                   | tools                         | disallowedTools               | body                           |
      | runner.md | runner | Uses every tool but the echo. | Read, mcp__plugin_demo_tagged | mcp__plugin_demo_tagged__echo | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                |
      | cascade            | info     | true         |                                                                                                                                                                                        |
      | mcp-config-notices | warning  | false        | [{"kind":"agent-grant-left-out","scope":"user","plugin":"demo","server":"plugin_demo_tagged_","agent":"demo:runner","serverTool":"mcp__plugin_demo_tagged_","tools":[],"starts":true}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-runner.md" with this text:
      """
      ---
      name: demo:runner
      description: Uses every tool but the echo.
      aliases: pi-claude-marketplace-demo-runner
      tools: read
      excludeTools: mcp__plugin_demo_tagged__echo,mcp__plugin_demo_tagged___echo,mcp__plugin_demo_tagged___echo_71cd7e1b,mcp__plugin_demo_tagged_
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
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
          - the agent does not get the server "plugin_demo_tagged_", because the agent denies one or more of its tools. The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server. To give the agent all of them, name mcp__plugin_demo_tagged_ in the tools of a pi-subagents agent override.
      ---

      Call the tools the task names.
      """

  @adapter-only
  Scenario: An agent whose only tools are left out cannot start, and the install says so (D-PO5-04, AG-11)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                       |
      | cascade            | info     | true         |                                                                                                                                                                                               |
      | mcp-config-notices | warning  | false        | [{"kind":"agent-grant-left-out","scope":"user","plugin":"demo","server":"plugin_demo_tagged_","agent":"demo:runner","serverTool":"mcp__plugin_demo_tagged_","tools":["echo"],"starts":false}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user reloads pi
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Then the scripted model plays these steps:
      | reply | tool     | arguments                                 |
      |       | subagent | {"agent":"demo:runner","task":"say ping"} |
      | Done. |          |                                           |
    When the user prompts "ask the runner to say ping"
    Then the model receives these calls:
      | call | role        | text                                                         |
      | 1    | user        | ask the runner to say ping                                   |
      | 2    | user        | ask the runner to say ping                                   |
      | 2    | assistant   | tool call subagent {"agent":"demo:runner","task":"say ping"} |
      | 2    | tool result | subagent failed: error                                       |

  @builtin-only
  Scenario: Under Pi's built-in MCP, an agent keeps its single tool of a server whose arguments name a secret (D-PO5-04, OPTSEC-03)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-runner.md" with this text:
      """
      ---
      name: demo:runner
      description: Calls the tools the task names.
      aliases: pi-claude-marketplace-demo-runner
      tools: mcp:plugin_demo_tagged/echo
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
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
  Scenario: An agent's grant follows its server when a saved secret takes the server's entry away (D-PO5-04, D-MB-03)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    When the user reloads pi
    Then the installed mcp agent names these tools: "mcp:plugin_demo_tagged_"
    When the user runs "/claude:plugin configure demo@fixtures token=core-7"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Then the installed mcp agent names these tools: "mcp__plugin_demo_tagged_"
    When the user copies the installed mcp agent and the agents index
    When the user reloads pi
    Then the session reports no results
    Then the installed mcp agent and the agents index are the files that the user copied

  @adapter-only
  Scenario: One reload after a secret written by hand gives an agent its new grant when the entry of the server held fields of the user (D-PO5-04, D-PO5-03)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written these fields on the mcp server "plugin_demo_tagged_" in the mcp-adapter.json file of the user scope:
      """
      {"directTools": true}
      """
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "/demo"
    When the user rewrites the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                            |
      | mcp-config-notices | warning  | false        | [{"kind":"entry-fields-dropped","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_tagged_","fields":["directTools"]}] |
    Then the installed mcp agent names these tools: "mcp__plugin_demo_tagged_"
    When the user copies the installed mcp agent and the agents index
    When the user reloads pi
    Then the session reports no results
    Then the installed mcp agent and the agents index are the files that the user copied

  @adapter-only
  Scenario: One reload after a secret written by hand gives an agent its new grant when mcp-adapter.json held a comment (D-PO5-04, AFILE-04)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "/demo"
    Given the user has added a comment to the mcp-adapter.json file of the user scope
    When the user rewrites the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                |
      | mcp-config-notices | warning  | false        | [{"kind":"comments-dropped","scope":"user","file":"mcp-adapter.json"}] |
    Then the installed mcp agent names these tools: "mcp__plugin_demo_tagged_"

  @adapter-only
  Scenario: A load names once the agent that loses its single tool after a secret written by hand (D-PO5-04)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "Read, mcp__plugin_demo_tagged__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "/demo"
    When the user rewrites the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                      |
      | mcp-config-notices | warning  | false        | [{"kind":"agent-grant-left-out","scope":"user","plugin":"demo","server":"plugin_demo_tagged_","agent":"demo:runner","serverTool":"mcp__plugin_demo_tagged_","tools":["echo"],"starts":true}] |
    Then the installed mcp agent names these tools: "read"
    When the user reloads pi
    Then the session reports no results

  @adapter-only
  Scenario: A load names the agent that it cannot bring up to date while another process holds the lock of the scope (D-PO5-04, D-06)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the user has run "/claude:plugin configure demo@fixtures token=core-7", which did not fail
    Given another process holds the state lock of the user scope
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | notices                                                                             | summary                      | tally failures | tally label | tally warnings |
      | reconcile-applied-cascade | error    | false        |                                                                                     | Some operations have failed. | 2              | Reconcile   | 0              |
      | mcp-config-notices        | warning  | false        | [{"kind":"agent-not-updated","scope":"user","plugin":"demo","agent":"demo:runner"}] |                              |                |             |                |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons   | scope | cause chain                                                                                                    | cause truncated | leaks | rollback partial |
      | state.json       | user              | failed             | lock held           | state.json@state.json | state.json | failed | lock held | user  | Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes. | false           |       |                  |
    Then the installed mcp agent names these tools: "mcp:plugin_demo_tagged_"

  @adapter-only
  Scenario: A load names no agent whose file is right already while another process holds the lock of the scope (D-PO5-04, D-06)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the user has copied the agents index
    Given the user has run "/claude:plugin configure demo@fixtures token=core-7", which did not fail
    Given the user has reloaded pi
    Given the agents index is the copy again, as a load that ended early leaves it
    Given another process holds the state lock of the user scope
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                      | tally failures | tally label | tally warnings |
      | reconcile-applied-cascade | error    | false        | Some operations have failed. | 2              | Reconcile   | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons   | scope | cause chain                                                                                                    | cause truncated | leaks | rollback partial |
      | state.json       | user              | failed             | lock held           | state.json@state.json | state.json | failed | lock held | user  | Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes. | false           |       |                  |
    Then the installed mcp agent names these tools: "mcp__plugin_demo_tagged_"

  @adapter-only
  Scenario: A load without pi-subagents names no agent while another process holds the lock of the scope (D-PO5-04, D-06)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged"
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the user has run "/claude:plugin configure demo@fixtures token=core-7", which did not fail
    Given another process holds the state lock of the user scope
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                      | tally failures | tally label | tally warnings |
      | reconcile-applied-cascade | error    | false        | Some operations have failed. | 2              | Reconcile   | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons   | scope | cause chain                                                                                                    | cause truncated | leaks | rollback partial |
      | state.json       | user              | failed             | lock held           | state.json@state.json | state.json | failed | lock held | user  | Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes. | false           |       |                  |
    Then the installed mcp agent names these tools: "mcp:plugin_demo_tagged_"

  @own-implementation
  Scenario: An agent of a server that runs without an entry keeps its grant over a switch of the MCP implementation (D-PO5-04, D-MB-03)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "mcp__plugin_demo_tagged"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-subagents   |
      | pi-mcp-adapter |
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    When the user reloads pi
    Then the installed mcp agent names these tools: "mcp__plugin_demo_tagged_"
    When the user restarts pi without pi-mcp-adapter
    Then the session reports no results
    When the user restarts pi with pi's built-in mcp turned on
    Then the session reports no results
    Then the installed mcp agent names these tools: "mcp:plugin_demo_tagged"
    When the user restarts pi with pi-mcp-adapter
    Then the session reports no results
    Then the installed mcp agent names these tools: "mcp__plugin_demo_tagged_"

  @own-implementation
  Scenario: A switch back to pi-mcp-adapter names once the agent that loses its single tool of a server that runs without an entry (D-PO5-04, D-MB-03)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" granted the mcp tool "Read, mcp__plugin_demo_tagged__echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-subagents   |
      | pi-mcp-adapter |
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    When the user restarts pi without pi-mcp-adapter
    Then the session reports no results
    When the user restarts pi with pi's built-in mcp turned on
    Then the session reports no results
    Then the installed mcp agent names these tools: "read,mcp:plugin_demo_tagged/echo"
    When the user restarts pi with pi-mcp-adapter
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                      |
      | mcp-config-notices | warning  | false        | [{"kind":"agent-grant-left-out","scope":"user","plugin":"demo","server":"plugin_demo_tagged_","agent":"demo:runner","serverTool":"mcp__plugin_demo_tagged_","tools":["echo"],"starts":true}] |
    Then the installed mcp agent names these tools: "read"
    When the user reloads pi
    Then the session reports no results

  @adapter-only
  Scenario: A first install with a secret names the agent that loses its single tool, once (D-PO5-04, D-PO3-03)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description     | tools                               | body                           |
      | runner.md | runner | Calls the echo. | Read, mcp__plugin_demo_tagged__echo | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    When the user runs "/claude:plugin install demo@fixtures --config token=core-7"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                      | advisories           |
      | cascade            | info     | true         |                                                                                                                                                                                              | Configuration saved. |
      | mcp-config-notices | warning  | false        | [{"kind":"agent-grant-left-out","scope":"user","plugin":"demo","server":"plugin_demo_tagged_","agent":"demo:runner","serverTool":"mcp__plugin_demo_tagged_","tools":["echo"],"starts":true}] |                      |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Then the installed mcp agent names these tools: "read"
    When the user runs "/claude:plugin info demo@fixtures --scope user"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                                                                                                                                                                                                                  |
      | marketplace details autoupdate | false                                                                                                                                                                                                                                                                                                                                                                        |
      | marketplace name               | fixtures                                                                                                                                                                                                                                                                                                                                                                     |
      | marketplace scope              | user                                                                                                                                                                                                                                                                                                                                                                         |
      | needs reload                   | false                                                                                                                                                                                                                                                                                                                                                                        |
      | plugin components agents       | pi-claude-marketplace-demo-runner                                                                                                                                                                                                                                                                                                                                            |
      | plugin components mcp          | [{"name":"plugin:demo:tagged","registeredName":"plugin_demo_tagged_","status":"connected"}]                                                                                                                                                                                                                                                                                  |
      | plugin components resolved     | true                                                                                                                                                                                                                                                                                                                                                                         |
      | plugin components skills       | demo-skill                                                                                                                                                                                                                                                                                                                                                                   |
      | plugin id                      | demo@fixtures                                                                                                                                                                                                                                                                                                                                                                |
      | plugin name                    | demo                                                                                                                                                                                                                                                                                                                                                                         |
      | plugin notes                   | agent "demo:runner" does not get these tools of the server "plugin_demo_tagged_": echo. The command, arguments, or address of the server hold a secret, so the server runs without an entry, and pi-subagents can give an agent only all tools of such a server. To give the agent all of them, name mcp__plugin_demo_tagged_ in the tools of a pi-subagents agent override. |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":true,"state":"set"}]                                                                                                                                                                                                                                                                                             |
      | plugin reasons                 |                                                                                                                                                                                                                                                                                                                                                                              |
      | plugin requires                | [{"companion":"mcp","missing":false},{"companion":"pi-subagents","missing":false}]                                                                                                                                                                                                                                                                                           |
      | plugin scope                   | user                                                                                                                                                                                                                                                                                                                                                                         |
      | plugin status                  | installed                                                                                                                                                                                                                                                                                                                                                                    |
      | plugin version                 | 1.0.0                                                                                                                                                                                                                                                                                                                                                                        |
      | severity                       | info                                                                                                                                                                                                                                                                                                                                                                         |
    When the user runs "/claude:plugin configure demo@fixtures token=blue-7"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |

  @adapter-only
  Scenario: Saving a secret names the agent that loses its single tool, and the next start does not name it again (D-PO5-04, D-PO1-07)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description     | tools                               | body                           |
      | runner.md | runner | Calls the echo. | Read, mcp__plugin_demo_tagged__echo | Call the tools the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    When the user runs "/claude:plugin configure demo@fixtures token=core-7"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                      |
      | cascade            | info     | true         |                                                                                                                                                                                              |
      | mcp-config-notices | warning  | false        | [{"kind":"agent-grant-left-out","scope":"user","plugin":"demo","server":"plugin_demo_tagged_","agent":"demo:runner","serverTool":"mcp__plugin_demo_tagged_","tools":["echo"],"starts":true}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    When the user restarts pi with pi-mcp-adapter
    Then the session reports no results
    Then the installed mcp agent names these tools: "read"
