Feature: Marketplace failure messages

  A failed marketplace command says what went wrong and how to fix it, and it
  shows no credential, and its debug log names no absolute path. The scenarios
  run against the run's loopback https git host and the ssh stand-in.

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

  Scenario: With the debug log on, a failed marketplace add logs one line for the git command that failed, which names no operand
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

  Scenario: With the debug log on, an update whose checkout git cannot read logs the failed read with no absolute path
    Given the marketplace "tools" is published as a url source
    Given pi runs with the environment variable "PI_CLAUDE_MARKETPLACE_DEBUG" set to "1"
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" has the description "Tools after the update"
    Given the checkout of the marketplace "tools" in the project scope has a head file that git cannot read
    When the user runs "/claude:plugin marketplace update tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status  |
      | tools | project | updated |
    Then pi's debug log holds these git lines:
      | line                                                                                                  |
      | [git] git rev-parse --verify failed (not-a-repository, exit code 128)                                 |
      | [git] checkout HEAD of tools unreadable: git rev-parse --verify failed: not-a-repository, exit code 128 |
    Then pi's debug log holds no absolute sandbox path

  Scenario: Adding a marketplace over ssh whose host key changed fails as authentication required and says how to replace the old key
    Given the marketplace "tools" is published as a url source
    Given the user's ssh has a different host key on record for "127.0.0.1"
    When the user runs "/claude:plugin marketplace add git@127.0.0.1:acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name             | marketplace scope | marketplace status | id                           | name                         | status | reasons                 | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | cause truncated |
      | git@127.0.0.1:acme/tools.git | project           | failed             | git@127.0.0.1:acme/tools.git | git@127.0.0.1:acme/tools.git | failed | authentication required | project |       |                  | git clone --depth failed: ssh-host-key-changed, exit code 128, The SSH host key of 127.0.0.1 does not match the key in your known_hosts file. Either the server has a new key, or another computer acts as the server. To remove the old key, run ssh-keygen -R 127.0.0.1. Then connect to the server once by hand, make sure that the new key is correct, and accept it., git printed: een changed.; The fingerprint for the ECDSA key sent by the remote host is; SHA256:stand-in-ecdsa-host-key-fingerprint.; Please contact your system administrator.; Add correct host key in known_hosts to get rid of this message.; Offending ECDSA key in known_hosts:3; Host key for 127.0.0.1 has changed and you have requested strict checking.; Host key verification failed.; fatal: Could not read from remote repository.; Please make sure you have the correct access rights; and the repository exists. | false           |
    Then the command result contains no absolute sandbox path
    Then the user's ssh receives these launches:
      | argv                                                                                                                 |
      | -o BatchMode=yes -o StrictHostKeyChecking=yes -o SendEnv=GIT_PROTOCOL git@127.0.0.1 git-upload-pack 'acme/tools.git' |
    Then the git host receives no request
    Then the project scope holds no marketplace record

  Scenario: Adding a marketplace over ssh whose host key the user's ssh does not know fails as authentication required and says how to add it
    Given the marketplace "tools" is published as a url source
    Given the user's ssh does not know the host key for "127.0.0.1"
    When the user runs "/claude:plugin marketplace add git@127.0.0.1:acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name             | marketplace scope | marketplace status | id                           | name                         | status | reasons                 | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | cause truncated |
      | git@127.0.0.1:acme/tools.git | project           | failed             | git@127.0.0.1:acme/tools.git | git@127.0.0.1:acme/tools.git | failed | authentication required | project |       |                  | git clone --depth failed: ssh-host-key-unknown, exit code 128, The SSH host key of 127.0.0.1 is not in your known_hosts file. To add it, run ssh -T git@127.0.0.1 once, and make sure that the fingerprint it shows is correct. You can also use an HTTPS URL, which is the better choice for a public repository., git printed: Cloning into '{uuid}'...; Host key verification failed.; fatal: Could not read from remote repository.; Please make sure you have the correct access rights; and the repository exists. | false           |
    Then the user's ssh receives these launches:
      | argv                                                                                                                 |
      | -o BatchMode=yes -o StrictHostKeyChecking=yes -o SendEnv=GIT_PROTOCOL git@127.0.0.1 git-upload-pack 'acme/tools.git' |
    Then the git host receives no request
    Then the project scope holds no marketplace record

  Scenario: Adding a marketplace over ssh from a host name ssh cannot resolve fails as network unreachable and says to check the connection
    When the user runs "/claude:plugin marketplace add git@git.example.invalid:acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                       | marketplace scope | marketplace status | id                                     | name                                   | status | reasons             | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                           | cause truncated |
      | git@git.example.invalid:acme/tools.git | project           | failed             | git@git.example.invalid:acme/tools.git | git@git.example.invalid:acme/tools.git | failed | network unreachable | project |       |                  | git clone --depth failed: network, exit code 128, A network error or a network timeout stopped git. Make sure that your internet connection works. Then run the command again., git printed: Cloning into '{uuid}'...; ssh: Could not resolve hostname git.example.invalid: Name or service not known; fatal: Could not read from remote repository.; Please make sure you have the correct access rights; and the repository exists. | false           |
    Then the user's ssh receives these launches:
      | argv                                                                                                                          |
      | -o BatchMode=yes -o StrictHostKeyChecking=yes -o SendEnv=GIT_PROTOCOL git@git.example.invalid git-upload-pack 'acme/tools.git' |
    Then the git host receives no request
    Then the project scope holds no marketplace record

  Scenario: With CLAUDE_CODE_PLUGIN_PREFER_HTTPS set, adding a private GitHub marketplace with no credential fails as authentication required and says how to set up the credential helper
    Given the marketplace "tools" is published as a github source
    Given the git host requires the user "x-access-token" with the password "stand-in-access-token" for the marketplace "tools"
    Given pi runs with github's requests routed to the git host and the environment variable "CLAUDE_CODE_PLUGIN_PREFER_HTTPS" set to "1"
    When the user runs "/claude:plugin marketplace add acme/tools --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id         | name       | status | reasons                 | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | cause truncated | marketplace clone note | marketplace clone url             |
      | acme/tools       | project           | failed             | acme/tools | acme/tools | failed | authentication required | project |       |                  | git clone --depth failed: https-auth, exit code 128, HTTPS authentication with GitHub failed. Make sure that your git credential helper is set up, for example with gh auth login. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds., git printed: Cloning into '{uuid}'...; fatal: could not read Username for 'https://github.com': terminal prompts disabled | false           | via-https              | https://github.com/acme/tools.git |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 401    |
    Then the user's ssh receives no launch
    Then the project scope holds no marketplace record

  Scenario: Updating a url marketplace whose git host holds the request past CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS fails as network unreachable and says how to raise the limit
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" is added to the project scope
    Given the git host holds the response body for the marketplace "tools"
    Given pi runs with the environment variable "CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS" set to "1000"
    When the user runs "/claude:plugin marketplace update tools --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id    | name  | status | reasons             | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | tools            | project           | failed             | tools | tools | failed | network unreachable | project |       |                  | Failed to update marketplace "tools"., git ls-remote timed out after 1000 ms, This extension stopped git after 1 second, the time limit for one git command. A large repository can need more time. To raise the limit, start Pi with CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS set to a number of milliseconds, for example 300000 for 5 minutes. | false           |
    Then the git host receives these requests:
      | method | path                                              | status  |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | dropped |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | dropped |

  Scenario: Adding a marketplace from a URL whose password and query token the git host refuses shows neither in pi's json mode
    Given the marketplace "tools" is published as a url source
    Given the git host answers 404 for the marketplace "tools"
    When the user runs "/claude:plugin marketplace add https://alice:pw-word@{git host}/acme/tools.git?private_token=token-word --scope project" in pi's json mode
    Then the command reports these results:
      | kind    | severity | needs reload | summary                      |
      | cascade | error    | false        | Some operations have failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name                                        | marketplace scope | marketplace status | id                                                      | name                                                    | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                                                                                            | cause truncated |
      | https://***@{git host}/acme/tools.git?private_token=*** | project           | failed             | https://***@{git host}/acme/tools.git?private_token=*** | https://***@{git host}/acme/tools.git?private_token=*** | failed | source missing | project |       |                  | git clone --depth failed: repository-not-found, exit code 128, git printed: Cloning into '{uuid}'...; fatal: repository 'https://{git host}/acme/tools.git/' not found | false           |
    Then no result of the command contains "pw-word"
    Then no result of the command contains "token-word"
    Then the git host receives these requests:
      | method | path                                                                       | status |
      | GET    | /acme/tools.git?private_token=token-word/info/refs&service=git-upload-pack | 404    |

  Scenario: Adding a marketplace from a URL whose password and query token the git host refuses prints nothing in pi's print mode
    Given the marketplace "tools" is published as a url source
    Given the git host answers 404 for the marketplace "tools"
    When the user runs "/claude:plugin marketplace add https://alice:pw-word@{git host}/acme/tools.git?private_token=token-word --scope project" in pi's print mode
    Then pi's print mode exits with code 0 and prints nothing
    Then the git host receives these requests:
      | method | path                                                                       | status |
      | GET    | /acme/tools.git?private_token=token-word/info/refs&service=git-upload-pack | 404    |
