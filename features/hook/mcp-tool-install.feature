Feature: Hook MCP tool install

  Only pi-mcp-adapter can run a hook of the type mcp_tool (D-RG14-04). So the
  MCP implementation that pi runs decides what an install asks for and what the
  plugin's row says. A local marketplace stands in for a published one, and a
  stub server, which is a test double, for a real MCP server.

  @builtin-only
  Scenario: Installing a plugin with an MCP tool hook asks for --partial, under Pi's built-in MCP
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons           | hint            |
      | fixtures         | project           | demo@fixtures | demo | partially-available | unsupported hooks | partial-install |
    Then the project scope has no installed plugins

  @builtin-only
  Scenario: Installing with --partial a plugin with an MCP tool hook names pi-mcp-adapter, under Pi's built-in MCP
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --partial"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons                                    | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported hooks, requires pi-mcp-adapter | project | 1.0.0   |

  @builtin-only
  Scenario: The plugin list shows a plugin with an MCP tool hook as partially installed, under Pi's built-in MCP
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --partial", which did not fail
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons                                    | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported hooks, requires pi-mcp-adapter | project | 1.0.0   |

  @own-implementation
  Scenario: A plugin with an MCP tool hook installs with no MCP implementation and names pi-mcp-adapter
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | guard  | echo | {"text":"${tool_input.command}"} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user's pi settings turn off pi's built-in mcp
    Given pi runs with the scripted model
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                 | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-mcp-adapter | user  | 1.0.0   |

  @own-implementation
  Scenario: Installing a plugin under Pi's built-in MCP moves a dependency with an MCP tool hook, installed without --partial, without asking
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.2.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | guard  | echo | {"text":"${tool_input.command}"} |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install lib@tools --scope user", which did not fail
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^2.0.0   |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | guard  | echo | {"text":"${tool_input.command}"} |
    Given pi runs with the scripted model
    When the user runs "/claude:plugin install app@tools --scope user"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status              | reasons                                                             | scope | version | from  | cause chain                                                           | cause truncated | leaks | rollback partial |
      | tools            | user              | app@tools | app       | installed           |                                                                     | user  | 1.0.0   |       |                                                                       |                 |       |                  |
      | tools            | user              | lib@tools | lib@tools | partially-installed | dependency current copy, unsupported hooks, requires pi-mcp-adapter | user  | 2.0.0   | 1.2.0 | constrained to the combined range (^2.0.0) -- required by "app@tools" | false           |       |                  |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 2.0.0   | true    |

  @builtin-only
  Scenario: Apply asks before it moves a plugin with an MCP tool hook to a version with a hook that Pi cannot run
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | guard  | echo | {"text":"${tool_input.command}"} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --partial", which did not fail
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event             | matcher | type     | server | tool | input                            |
      | guard | PreToolUse        | Bash    | mcp_tool | guard  | echo | {"text":"${tool_input.command}"} |
      | ask   | PermissionRequest | Bash    | command  |        |      |                                  |
    When the user runs "/claude:plugin apply --scope user"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade           |
      | severity       | warning                             |
      | needs reload   | false                               |
      | summary        | A plugin operation needs attention. |
      | tally label    | Reconcile                           |
      | tally failures | 0                                   |
      | tally warnings | 1                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status               | reasons           | hint                   | scope | version |
      | fixtures         | user              | demo@fixtures | demo | partially-upgradable | unsupported hooks | catalog-partial-update | user  | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
