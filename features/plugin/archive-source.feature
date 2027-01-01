Feature: Plugin archive source

  The archive host serves a local ZIP through the test HTTPS route.
  A failed download or extraction must leave the project unchanged.

  Background:
    Given pi runs with github's requests routed to the git host
    Given the marketplace "fixtures" is published as a dir source

  Scenario: A same-origin archive receives the stored and helper headers of its marketplace
    Given the registry hosts a catalog and a plugin zip on the same origin
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "tools": {
            "source": {
              "source": "url",
              "url": "https://registry.example/acme/tools/marketplace.json",
              "headers": { "Authorization": "old", "X-Registry": "stored-marker" },
              "headersHelper": "test \"$CLAUDE_CODE_MARKETPLACE_NAME\" = tools && test \"$CLAUDE_CODE_MARKETPLACE_URL\" = https://registry.example/acme/tools/marketplace.json && echo '{\"authorization\":\"Bearer private-marker\"}'"
            }
          }
        }
      }
      """
    Given the user has run "/claude:plugin import --scope user"
    When the user runs "/claude:plugin install demo@tools --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope | version |
      | tools            | user              | demo@tools | demo | installed |         | user  | 1.0.0   |
    Then the git host receives these catalog credentials:
      | path                   | authorization         | registry      |
      | /acme/plugins/demo.zip | Bearer private-marker | stored-marker |
    Then no result of the command contains "private-marker"
    Then no result of the command contains "stored-marker"

  Scenario: Installing a checked ZIP sends the entry headers to the archive url
    Given the marketplace offers a checked zip with entry headers for authorization, the plugin name, cookies and forwarding
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the archive host receives the authorization and plugin name without cookies or forwarding headers
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | demo-scan |

  Scenario: A wrong sha256 checksum leaves no plugin files
    Given the marketplace offers a zip with a wrong checksum
    Given the marketplace "fixtures" is added to the project scope
    Given the user saves the project plugin records and files
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                  | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed |                  | project | The plugin archive checksum does not match.  | false           |       |                  |
    Then the project plugin records and files match the saved copies

  Scenario: An escaping ZIP entry leaves no plugin files
    Given the marketplace offers a zip with a path outside the plugin
    Given the marketplace "fixtures" is added to the project scope
    Given the user saves the project plugin records and files
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                  | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed |                  | project | The plugin archive contains an unsafe path.  | false           |       |                  |
    Then the project plugin records and files match the saved copies

  Scenario: Declining a header helper prevents the download
    Given the marketplace offers a zip with a header helper
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then pi asks to run the helper for the archive
    When the user declines the plugin command
    Then neither the helper nor the archive host receives a request
    Then the project scope has no installed plugins

  Scenario: Every archive headersHelper run asks for fresh approval
    Given the marketplace offers a zip with a header helper
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then pi asks to run the helper for the archive
    When the user accepts the plugin command
    Then the archive host receives the helper's credential once
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | demo-scan |
    When the user types "/claude:plugin update demo@fixtures --scope project" in pi's terminal and presses "Enter"
    Then pi asks to run the helper for the archive
    When the user declines the plugin command
    Then the archive host receives no second credential

  Scenario: A failed archive update keeps the installed skill
    Given the marketplace offers a checked zip with entry headers for authorization, the plugin name, cookies and forwarding
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | demo-scan |
    When the user saves the project plugin records and files
    When the host replaces the archive with damaged bytes
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                  | cause truncated | leaks | rollback partial | version |
      | fixtures         | project           | demo@fixtures | demo | failed |                  | project | The plugin archive checksum does not match.  | false           |       |                  | 1.0.0   |
    Then the project plugin records and files match the saved copies
