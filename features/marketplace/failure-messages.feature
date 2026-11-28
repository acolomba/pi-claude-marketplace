Feature: Marketplace failure messages

  A failed marketplace command says what went wrong and how to fix it, and it
  shows no credential. The scenarios run against the run's loopback https git
  host and the ssh stand-in.

  Scenario: Adding a marketplace from a URL whose password and query token the git host refuses shows neither in the result
    Given the marketplace "tools" is published as a url source
    Given the git host answers 404 for the marketplace "tools"
    When the user runs "/claude:plugin marketplace add https://alice:pw-word@{git host}/acme/tools.git?private_token=token-word --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                                        | marketplace scope | marketplace status | id                                                      | name                                                    | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                                                                                            | cause truncated |
      | https://***@{git host}/acme/tools.git?private_token=*** | project           | failed             | https://***@{git host}/acme/tools.git?private_token=*** | https://***@{git host}/acme/tools.git?private_token=*** | failed | source missing | project |       |                  | git clone --depth failed: repository-not-found, exit code 128, git printed: Cloning into '{uuid}'...; fatal: repository 'https://{git host}/acme/tools.git/' not found | false           |
    Then no result of the command contains "pw-word"
    Then no result of the command contains "token-word"
    Then the git host receives these requests:
      | method | path                                                                       | status |
      | GET    | /acme/tools.git?private_token=token-word/info/refs&service=git-upload-pack | 404    |

  Scenario: With the debug log on, a failed marketplace add logs the git command that failed and no secret of its URL
    Given the marketplace "tools" is published as a url source
    Given the git host answers 404 for the marketplace "tools"
    Given pi runs with the environment variable "PI_CLAUDE_MARKETPLACE_DEBUG" set to "1"
    When the user runs "/claude:plugin marketplace add https://alice:pw-word@{git host}/acme/tools.git?private_token=token-word --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                                        | marketplace scope | marketplace status | id                                                      | name                                                    | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                                                                                            | cause truncated |
      | https://***@{git host}/acme/tools.git?private_token=*** | project           | failed             | https://***@{git host}/acme/tools.git?private_token=*** | https://***@{git host}/acme/tools.git?private_token=*** | failed | source missing | project |       |                  | git clone --depth failed: repository-not-found, exit code 128, git printed: Cloning into '{uuid}'...; fatal: repository 'https://{git host}/acme/tools.git/' not found | false           |
    Then pi's debug log holds these git lines:
      | line                                                                 |
      | [git] git clone --depth failed (repository-not-found, exit code 128) |
    Then pi's debug log does not contain "pw-word"
    Then pi's debug log does not contain "token-word"
