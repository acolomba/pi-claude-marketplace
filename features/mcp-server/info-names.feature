Feature: MCP server info names

  Plugin info shows each MCP server under the name the active MCP
  implementation registers it under, and under Claude Code's name with no
  implementation (D-MSN-01). A character outside letters, digits, _ and - in a
  server name becomes _ in that name. Pi's terminal session loads no
  pi-mcp-adapter, so the key under pi-mcp-adapter is read from the info
  fields. A local marketplace stands in for a published one, and no scenario
  starts the server.

  @adapter-only
  Scenario: Plugin info names an MCP server by its pi-mcp-adapter key beside its Claude Code name (D-MSN-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with this text:
      """
      {"mcpServers": {"my.db": {"command": "pi-cm-no-such-program"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin info demo@fixtures --scope user"
    Then the result has these fields:
      | kind                           | plugin-info                                                          |
      | marketplace details autoupdate | false                                                                |
      | marketplace name               | fixtures                                                             |
      | marketplace scope              | user                                                                 |
      | needs reload                   | false                                                                |
      | plugin components mcp          | [{"name":"plugin:demo:my.db","registeredName":"plugin_demo_my_db_"}] |
      | plugin components resolved     | true                                                                 |
      | plugin components skills       | demo-skill                                                           |
      | plugin id                      | demo@fixtures                                                        |
      | plugin name                    | demo                                                                 |
      | plugin reasons                 |                                                                      |
      | plugin requires                | [{"companion":"mcp","missing":false}]                                |
      | plugin status                  | available                                                            |
      | plugin version                 | 1.0.0                                                                |
      | severity                       | info                                                                 |

  @builtin-only
  Scenario: Plugin info shows an MCP server under its name in Pi's built-in MCP (D-MSN-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with this text:
      """
      {"mcpServers": {"my.db": {"command": "pi-cm-no-such-program"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin info demo@fixtures --scope user" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user] <no autoupdate>
        ○ demo v1.0.0 (available)
          mcp: plugin_demo_my_db
          skills: demo-skill
          requires: mcp
      """

  @own-implementation
  Scenario: Plugin info shows an MCP server under its Claude Code name with no MCP implementation (D-MSN-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with this text:
      """
      {"mcpServers": {"my.db": {"command": "pi-cm-no-such-program"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user's pi settings turn off pi's built-in mcp
    When the user runs "/claude:plugin info demo@fixtures --scope user" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user] <no autoupdate>
        ○ demo v1.0.0 (available)
          mcp: plugin:demo:my.db
          skills: demo-skill
          requires: mcp (missing)
      """
