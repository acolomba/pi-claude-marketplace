Feature: MCP server headers

  A remote server receives the headers that its plugin supplies at session registration.
  The helper can replace a static header without changing other headers (PMCP-01, D-CPL21-05).
  A loopback HTTP server records the requests.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "headers.cjs" with this text:
      """
      const env = process.env
      if (env.CLAUDE_CODE_MCP_SERVER_NAME !== 'plugin:demo:web') process.exit(1)
      if (!env.CLAUDE_CODE_MCP_SERVER_URL.startsWith('http://127.0.0.1:')) process.exit(1)
      console.log(JSON.stringify({'x-team': 'dynamic'}))
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers":{"web":{"type":"http","url":"${user_config.url}","headers":{"X-Team":"static","X-Keep":"yes"},"headersHelper":"node \"$CLAUDE_PLUGIN_ROOT/headers.cjs\""}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail

  @adapter-only
  Scenario: The adapter sends the plugin helper's headers on the first connection
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    When pi-mcp-adapter has listed the tools of the http mcp server "web"
    Then the http mcp server "web" receives these json-rpc requests:
      | request                        | x-team  | x-keep |
      | POST initialize                | dynamic | yes    |
      | POST notifications/initialized | dynamic | yes    |
      | POST tools/list                | dynamic | yes    |

  @builtin-only
  Scenario: Built-in MCP sends the plugin helper's headers on the first connection
    Given pi runs with the scripted model and the mcp implementation
    When pi's built-in mcp has listed the tools of the http mcp server "web" of the plugin "demo"
    Then the http mcp server "web" receives these json-rpc requests:
      | request                        | x-team  | x-keep |
      | POST initialize                | dynamic | yes    |
      | POST notifications/initialized | dynamic | yes    |
      | POST tools/list                | dynamic | yes    |
