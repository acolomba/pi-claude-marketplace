Feature: Marketplace sparse checkout

  Import reads the catalog at the configured path and checks out selected directories.
  A local git host serves repositories with both a default and a custom catalog.

  Scenario: Import installs a plugin from a git marketplace with a custom catalog and a sparse checkout
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" has the file "catalog/tools.json" at its root with this text:
      """
      {"owner":{"name":"fixtures"},"name":"tools","plugins":[{"name":"demo","source":"./plugins/demo"}]}
      """
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": {"demo@tools":true},
        "extraKnownMarketplaces":{"tools":{"source":{
          "source":"git","url":"https://{git host}/acme/tools.git",
          "path":"catalog/tools.json","sparsePaths":["catalog","plugins"]
        }}}
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id         | name | version | status    | reasons | scope |
      | tools            | user              | added              | demo@tools | demo | 1.0.0   | installed |         | user  |
    Then the checkout of the marketplace "tools" in the user scope holds these files:
      | file                                    |
      | catalog/tools.json                      |
      | plugins/demo/.claude-plugin/plugin.json |
      | plugins/demo/skills/demo-skill/SKILL.md |

  Scenario: Refresh keeps a github marketplace's custom catalog and sparse checkout after import
    Given the marketplace "tools" is published as a github source
    Given the user's ssh authenticates to "github.com" as "acme"
    Given pi runs with github's requests routed to the git host
    Given the marketplace "tools" has the file "catalog/tools.json" at its root with this text:
      """
      {"owner":{"name":"fixtures"},"name":"tools","plugins":[]}
      """
    Given the claude code settings file of the user scope holds this text:
      """
      {"extraKnownMarketplaces":{"tools":{"source":{
        "source":"github","repo":"acme/tools","path":"catalog/tools.json","sparsePaths":["catalog"]
      }}}}
      """
    Given the user has run "/claude:plugin import --scope user"
    Given the marketplace "tools" has the file "catalog/tools.json" at its root with this text:
      """
      {"owner":{"name":"fixtures"},"name":"tools","description":"New version","plugins":[]}
      """
    Given the marketplace "tools" has the file "catalog/news.txt" at its root with this text:
      """
      New version
      """
    When the user runs "/claude:plugin marketplace update tools --scope user"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace clone note | marketplace clone url         |
      | tools            | user              | updated            | via-ssh                | git@github.com:acme/tools.git |
    Then the checkout of the marketplace "tools" in the user scope holds these files:
      | file               |
      | catalog/news.txt   |
      | catalog/tools.json |
