Feature: Plugin model tools

  A model asks the extension's two tools which marketplaces and plugins exist and reads what they return,
  and neither tool changes anything. A scripted model stands in for the model and calls the tools, and
  local marketplaces and a loopback git host stand in for published ones.

  Scenario: A mapped agent keeps its model after disable and enable
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | plain | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | model  | body             |
      | helper.md | helper | Helps with the task. | sonnet | Answer the task. |
    Given the published plugin "plain" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | model  | body             |
      | helper.md | helper | Helps with the task. | sonnet | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --map-model"
    Given the user has run "/claude:plugin install plain@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable plain@fixtures --scope user"
    Given the user has run "/claude:plugin enable demo@fixtures --scope user"
    Given the user has run "/claude:plugin enable plain@fixtures --scope user"
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments                |
      |                        | subagent_agents | {"agent":"demo:helper"}  |
      |                        | subagent_agents | {"agent":"plain:helper"} |
      | The agents are listed. |                 |                          |
    When the user reloads pi
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-helper.md" with this text:
      """
      ---
      name: demo:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-demo-helper
      model: claude-sonnet-5-5
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: true
      advertise: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/helper.md
        originalModel: sonnet
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-plain-helper.md" with this text:
      """
      ---
      name: plain:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-plain-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritSkills: true
      advertise: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: plain
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/plain/agents/helper.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    When the user prompts "List the agents."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                   |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                       |
      | assistant   | tool call subagent_agents {"agent":"demo:helper"}                                                                                                                                                                                                                                                                      |
      | tool result | subagent_agents returned: agent demo:helper\npath {agent dir}/agents/pi-claude-marketplace-demo-helper.md\ndescription Helps with the task.\naliases pi-claude-marketplace-demo-helper\nmodel claude-sonnet-5-5\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
      | assistant   | tool call subagent_agents {"agent":"plain:helper"}                                                                                                                                                                                                                                                                     |
      | tool result | subagent_agents returned: agent plain:helper\npath {agent dir}/agents/pi-claude-marketplace-plain-helper.md\ndescription Helps with the task.\naliases pi-claude-marketplace-plain-helper\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.             |

  Rule: List tools report the marketplaces and plugins without changing them

  Background:
    Given pi runs with the scripted model
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 1.0.0   |
      | delta | 1.0.0   |
      | eps   | 1.0.0   |
      | gamma | 1.0.0   |
    Given the published plugin "delta" of the marketplace "tools" has an output style
    Given the published plugin "gamma" of the marketplace "tools" has an output style
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kilo | 1.0.0   |
      | lima | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install alpha@tools --scope project"
    Given the user has run "/claude:plugin install delta@tools --scope project --partial"
    Given the user has run "/claude:plugin install eps@tools --scope project"
    Given the user has run "/claude:plugin disable eps@tools --scope project"
    Given the user has run "/claude:plugin install kilo@extras --scope user"
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 2.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "alpha", "source": "./plugins/alpha", "version": "2.0.0" },
          { "name": "beta", "source": "./plugins/beta", "version": "1.0.0" },
          { "name": "delta", "source": "./plugins/delta", "version": "1.0.0" },
          { "name": "eps", "source": "./plugins/eps", "version": "1.0.0" },
          { "name": "gamma", "source": "./plugins/gamma", "version": "1.0.0" },
          { "name": "npmp", "source": { "source": "npm", "package": "npmp" }, "version": "1.0.0" }
        ]
      }
      """
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the user has reloaded pi

  Scenario: The model reads the marketplaces the list tool returns
    Given the scripted model plays these steps:
      | reply                        | tool                       | arguments |
      |                              | pi_claude_marketplace_list | {}        |
      | Two marketplaces are set up. |                            |           |
    When the user prompts "Which marketplaces are set up?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                     |
      | 1    | user        | Which marketplaces are set up?                                                                                                                                                           |
      | 2    | user        | Which marketplaces are set up?                                                                                                                                                           |
      | 2    | assistant   | tool call pi_claude_marketplace_list {}                                                                                                                                                  |
      | 2    | tool result | pi_claude_marketplace_list returned: [project] tools -- 7 available • 3 installed -- {home}/marketplaces/tools\n[user] extras -- 2 available • 1 installed -- {home}/marketplaces/extras |

  Scenario: A list call with a scope returns only the marketplaces of that scope
    Given the scripted model plays these steps:
      | reply                           | tool                       | arguments           |
      |                                 | pi_claude_marketplace_list | {"scope":"user"}    |
      |                                 | pi_claude_marketplace_list | {"scope":"project"} |
      | Each scope has one marketplace. |                            |                     |
    When the user prompts "Which marketplaces does each scope have?"
    Then the model receives these calls:
      | call | role        | text                                                                                                           |
      | 1    | user        | Which marketplaces does each scope have?                                                                       |
      | 2    | user        | Which marketplaces does each scope have?                                                                       |
      | 2    | assistant   | tool call pi_claude_marketplace_list {"scope":"user"}                                                          |
      | 2    | tool result | pi_claude_marketplace_list returned: [user] extras -- 2 available • 1 installed -- {home}/marketplaces/extras  |
      | 3    | user        | Which marketplaces does each scope have?                                                                       |
      | 3    | assistant   | tool call pi_claude_marketplace_list {"scope":"user"}                                                          |
      | 3    | tool result | pi_claude_marketplace_list returned: [user] extras -- 2 available • 1 installed -- {home}/marketplaces/extras  |
      | 3    | assistant   | tool call pi_claude_marketplace_list {"scope":"project"}                                                       |
      | 3    | tool result | pi_claude_marketplace_list returned: [project] tools -- 7 available • 3 installed -- {home}/marketplaces/tools |

  Scenario: A list call with a scope the tool does not accept reaches the model as invalid arguments
    Given the scripted model plays these steps:
      | reply                  | tool                       | arguments              |
      |                        | pi_claude_marketplace_list | {"scope":"everywhere"} |
      | The scope was refused. |                            |                        |
    When the user prompts "Which marketplaces are set up everywhere?"
    Then the model receives these calls:
      | call | role        | text                                                        |
      | 1    | user        | Which marketplaces are set up everywhere?                   |
      | 2    | user        | Which marketplaces are set up everywhere?                   |
      | 2    | assistant   | tool call pi_claude_marketplace_list {"scope":"everywhere"} |
      | 2    | tool result | pi_claude_marketplace_list failed: invalid arguments: scope |

  Scenario: A plugin list call with a scope the tool does not accept reaches the model as invalid arguments
    Given the scripted model plays these steps:
      | reply                  | tool                              | arguments              |
      |                        | pi_claude_marketplace_plugin_list | {"scope":"everywhere"} |
      | The scope was refused. |                                   |                        |
    When the user prompts "Which plugins are there everywhere?"
    Then the model receives these calls:
      | call | role        | text                                                               |
      | 1    | user        | Which plugins are there everywhere?                                |
      | 2    | user        | Which plugins are there everywhere?                                |
      | 2    | assistant   | tool call pi_claude_marketplace_plugin_list {"scope":"everywhere"} |
      | 2    | tool result | pi_claude_marketplace_plugin_list failed: invalid arguments: scope |

  Scenario: The plugin list tool returns the install status and compatibility of every plugin
    Given the scripted model plays these steps:
      | reply                 | tool                              | arguments |
      |                       | pi_claude_marketplace_plugin_list | {}        |
      | Here are the plugins. |                                   |           |
    When the user prompts "Which plugins are there?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                       |
      | 1    | user        | Which plugins are there?                                                                                                                                                                                                                                                                                                                                                                                                   |
      | 2    | user        | Which plugins are there?                                                                                                                                                                                                                                                                                                                                                                                                   |
      | 2    | assistant   | tool call pi_claude_marketplace_plugin_list {}                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | tool result | pi_claude_marketplace_plugin_list returned: Marketplace extras (user)\n  [installed] kilo  1.0.0\n  [available] lima  1.0.0\nMarketplace tools (project)\n  [installed] alpha  1.0.0\n  [available] beta  1.0.0\n  [installed] delta  1.0.0  (unsupported component)\n  [disabled] eps  1.0.0\n  [unavailable] gamma  1.0.0  (unsupported component)\n  [available] ghp\n  [unavailable] npmp  1.0.0  (unsupported source) |

  Scenario: The installed filter returns only the installed plugins that are enabled
    Given the scripted model plays these steps:
      | reply                        | tool                              | arguments          |
      |                              | pi_claude_marketplace_plugin_list | {"installed":true} |
      | Three plugins are installed. |                                   |                    |
    When the user prompts "Which plugins are installed?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                           |
      | 1    | user        | Which plugins are installed?                                                                                                                                                                                   |
      | 2    | user        | Which plugins are installed?                                                                                                                                                                                   |
      | 2    | assistant   | tool call pi_claude_marketplace_plugin_list {"installed":true}                                                                                                                                                 |
      | 2    | tool result | pi_claude_marketplace_plugin_list returned: Marketplace extras (user)\n  [installed] kilo  1.0.0\nMarketplace tools (project)\n  [installed] alpha  1.0.0\n  [installed] delta  1.0.0  (unsupported component) |

  Scenario: The available filter returns the plugins the user can install, including git plugins not cloned yet
    Given the scripted model plays these steps:
      | reply                           | tool                              | arguments          |
      |                                 | pi_claude_marketplace_plugin_list | {"available":true} |
      | Three plugins can be installed. |                                   |                    |
    When the user prompts "Which plugins can I install?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                        |
      | 1    | user        | Which plugins can I install?                                                                                                                                                |
      | 2    | user        | Which plugins can I install?                                                                                                                                                |
      | 2    | assistant   | tool call pi_claude_marketplace_plugin_list {"available":true}                                                                                                              |
      | 2    | tool result | pi_claude_marketplace_plugin_list returned: Marketplace extras (user)\n  [available] lima  1.0.0\nMarketplace tools (project)\n  [available] beta  1.0.0\n  [available] ghp |

  Scenario: The unavailable filter returns only the plugins this system cannot install
    Given the scripted model plays these steps:
      | reply                            | tool                              | arguments            |
      |                                  | pi_claude_marketplace_plugin_list | {"unavailable":true} |
      | Two plugins cannot be installed. |                                   |                      |
    When the user prompts "Which plugins cannot be used here?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                         |
      | 1    | user        | Which plugins cannot be used here?                                                                                                                                                                                           |
      | 2    | user        | Which plugins cannot be used here?                                                                                                                                                                                           |
      | 2    | assistant   | tool call pi_claude_marketplace_plugin_list {"unavailable":true}                                                                                                                                                             |
      | 2    | tool result | pi_claude_marketplace_plugin_list returned: Marketplace extras (user)\n  (no plugins)\nMarketplace tools (project)\n  [unavailable] gamma  1.0.0  (unsupported component)\n  [unavailable] npmp  1.0.0  (unsupported source) |

  Scenario: The disabled filter returns only the installed plugins that are disabled
    Given the scripted model plays these steps:
      | reply                   | tool                              | arguments         |
      |                         | pi_claude_marketplace_plugin_list | {"disabled":true} |
      | One plugin is disabled. |                                   |                   |
    When the user prompts "Which plugins are disabled?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                        |
      | 1    | user        | Which plugins are disabled?                                                                                                                 |
      | 2    | user        | Which plugins are disabled?                                                                                                                 |
      | 2    | assistant   | tool call pi_claude_marketplace_plugin_list {"disabled":true}                                                                               |
      | 2    | tool result | pi_claude_marketplace_plugin_list returned: Marketplace extras (user)\n  (no plugins)\nMarketplace tools (project)\n  [disabled] eps  1.0.0 |

  Scenario: Two filters together return the plugins of either filter
    Given the scripted model plays these steps:
      | reply          | tool                              | arguments                             |
      |                | pi_claude_marketplace_plugin_list | {"installed":true,"unavailable":true} |
      | Here they are. |                                   |                                       |
    When the user prompts "Which plugins are installed or unavailable?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                     |
      | 1    | user        | Which plugins are installed or unavailable?                                                                                                                                                                                                                                                                              |
      | 2    | user        | Which plugins are installed or unavailable?                                                                                                                                                                                                                                                                              |
      | 2    | assistant   | tool call pi_claude_marketplace_plugin_list {"installed":true,"unavailable":true}                                                                                                                                                                                                                                        |
      | 2    | tool result | pi_claude_marketplace_plugin_list returned: Marketplace extras (user)\n  [installed] kilo  1.0.0\nMarketplace tools (project)\n  [installed] alpha  1.0.0\n  [installed] delta  1.0.0  (unsupported component)\n  [unavailable] gamma  1.0.0  (unsupported component)\n  [unavailable] npmp  1.0.0  (unsupported source) |

  Scenario: A plugin list call naming a marketplace the asked scopes do not record reaches the model as an error
    Given the scripted model plays these steps:
      | reply                          | tool                              | arguments                                  |
      |                                | pi_claude_marketplace_plugin_list | {"marketplace":"ghost"}                    |
      |                                | pi_claude_marketplace_plugin_list | {"marketplace":"extras","scope":"project"} |
      | Neither marketplace was found. |                                   |                                            |
    When the user prompts "Which plugins do the ghost and extras marketplaces offer?"
    Then the model receives these calls:
      | call | role        | text                                                                                   |
      | 1    | user        | Which plugins do the ghost and extras marketplaces offer?                              |
      | 2    | user        | Which plugins do the ghost and extras marketplaces offer?                              |
      | 2    | assistant   | tool call pi_claude_marketplace_plugin_list {"marketplace":"ghost"}                    |
      | 2    | tool result | pi_claude_marketplace_plugin_list failed: Marketplace "ghost" not found.               |
      | 3    | user        | Which plugins do the ghost and extras marketplaces offer?                              |
      | 3    | assistant   | tool call pi_claude_marketplace_plugin_list {"marketplace":"ghost"}                    |
      | 3    | tool result | pi_claude_marketplace_plugin_list failed: Marketplace "ghost" not found.               |
      | 3    | assistant   | tool call pi_claude_marketplace_plugin_list {"marketplace":"extras","scope":"project"} |
      | 3    | tool result | pi_claude_marketplace_plugin_list failed: Marketplace "extras" not found.              |

  Scenario: No call to either tool changes the config, the installation record, or what is installed
    Given the config and installation record bytes of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    Given the scripted model plays these steps:
      | reply                | tool                              | arguments                                                                                                      |
      |                      | pi_claude_marketplace_list        | {"scope":"user"}                                                                                               |
      |                      | pi_claude_marketplace_plugin_list | {"marketplace":"tools","scope":"project","installed":true,"available":true,"unavailable":true,"disabled":true} |
      |                      | pi_claude_marketplace_plugin_list | {"marketplace":"ghost"}                                                                                        |
      | Nothing was changed. |                                   |                                                                                                                |
    When the user prompts "Look at the marketplaces and plugins without changing anything."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                      |
      | 1    | user        | Look at the marketplaces and plugins without changing anything.                                                                                                                                                                                                                                                                           |
      | 2    | user        | Look at the marketplaces and plugins without changing anything.                                                                                                                                                                                                                                                                           |
      | 2    | assistant   | tool call pi_claude_marketplace_list {"scope":"user"}                                                                                                                                                                                                                                                                                     |
      | 2    | tool result | pi_claude_marketplace_list returned: [user] extras -- 2 available • 1 installed -- {home}/marketplaces/extras                                                                                                                                                                                                                             |
      | 3    | user        | Look at the marketplaces and plugins without changing anything.                                                                                                                                                                                                                                                                           |
      | 3    | assistant   | tool call pi_claude_marketplace_list {"scope":"user"}                                                                                                                                                                                                                                                                                     |
      | 3    | tool result | pi_claude_marketplace_list returned: [user] extras -- 2 available • 1 installed -- {home}/marketplaces/extras                                                                                                                                                                                                                             |
      | 3    | assistant   | tool call pi_claude_marketplace_plugin_list {"marketplace":"tools","scope":"project","installed":true,"available":true,"unavailable":true,"disabled":true}                                                                                                                                                                                |
      | 3    | tool result | pi_claude_marketplace_plugin_list returned: Marketplace tools (project)\n  [installed] alpha  1.0.0\n  [available] beta  1.0.0\n  [installed] delta  1.0.0  (unsupported component)\n  [disabled] eps  1.0.0\n  [unavailable] gamma  1.0.0  (unsupported component)\n  [available] ghp\n  [unavailable] npmp  1.0.0  (unsupported source) |
      | 4    | user        | Look at the marketplaces and plugins without changing anything.                                                                                                                                                                                                                                                                           |
      | 4    | assistant   | tool call pi_claude_marketplace_list {"scope":"user"}                                                                                                                                                                                                                                                                                     |
      | 4    | tool result | pi_claude_marketplace_list returned: [user] extras -- 2 available • 1 installed -- {home}/marketplaces/extras                                                                                                                                                                                                                             |
      | 4    | assistant   | tool call pi_claude_marketplace_plugin_list {"marketplace":"tools","scope":"project","installed":true,"available":true,"unavailable":true,"disabled":true}                                                                                                                                                                                |
      | 4    | tool result | pi_claude_marketplace_plugin_list returned: Marketplace tools (project)\n  [installed] alpha  1.0.0\n  [available] beta  1.0.0\n  [installed] delta  1.0.0  (unsupported component)\n  [disabled] eps  1.0.0\n  [unavailable] gamma  1.0.0  (unsupported component)\n  [available] ghp\n  [unavailable] npmp  1.0.0  (unsupported source) |
      | 4    | assistant   | tool call pi_claude_marketplace_plugin_list {"marketplace":"ghost"}                                                                                                                                                                                                                                                                       |
      | 4    | tool result | pi_claude_marketplace_plugin_list failed: Marketplace "ghost" not found.                                                                                                                                                                                                                                                                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged
    Then the project scope stages these skills and prompts:
      | kind  | name        |
      | skill | alpha-skill |
      | skill | delta-skill |
    Then the user scope stages these skills and prompts:
      | kind  | name       |
      | skill | kilo-skill |
