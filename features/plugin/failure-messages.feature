Feature: Plugin failure messages

  A plugin install whose git command fails says what went wrong and how to fix it, and it
  shows no credential. A loopback https git host and an ssh stand-in answer every request.

  Scenario: Installing a plugin whose git host asks for a credential the user has not stored fails as authentication required and names the host
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host requires the user "alice" with the password "pw-word" for the plugin "urlp"
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons                 | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | authentication required | project |       |                  | git clone --depth failed: https-auth, exit code 128, HTTPS authentication with {git host} failed. Make sure that your git credential helper has a valid credential for {git host}, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds., git printed: Cloning into 'mirror-{clone key}'...; fatal: could not read Username for 'https://{git host}': terminal prompts disabled | false           |
    Then no result of the command contains "pw-word"
    Then the git host receives these requests:
      | method | path                                             | status |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | 401    |
    Then the project scope has no installed plugins

  Scenario: Installing a plugin whose git host holds the clone past CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS fails as network unreachable and says how to raise the limit
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds the response body for the plugin "urlp"
    Given pi runs with the environment variable "CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS" set to "1000"
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons             | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | network unreachable | project |       |                  | git clone --depth timed out after 1000 ms, This extension stopped git after 1 second, the time limit for one git command. A large repository can need more time. To raise the limit, start Pi with CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS set to a number of milliseconds, for example 300000 for 5 minutes., git printed: Cloning into 'mirror-{clone key}'... | false           |
    Then the git host receives these requests:
      | method | path                                             | status  |
      | GET    | /acme/urlp.git/info/refs?service=git-upload-pack | dropped |
    Then the project scope has no installed plugins

  Scenario: Installing a plugin over ssh whose key the host refuses fails as authentication required and names the host
    Given the git repository "sshp" holds these plugins:
      | name | version | path |
      | sshp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | sshp | ssh         | sshp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user's ssh is denied for "127.0.0.1"
    When the user runs "/claude:plugin install sshp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons                 | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated |
      | gits             | project           | sshp@gits | sshp | failed | authentication required | project |       |                  | git clone --depth failed: ssh-auth, exit code 128, SSH authentication with 127.0.0.1 failed. Make sure that your SSH keys are set up for 127.0.0.1, or use an HTTPS URL., git printed: Cloning into 'mirror-{clone key}'...; git@127.0.0.1: Permission denied (publickey).; fatal: Could not read from remote repository.; Please make sure you have the correct access rights; and the repository exists. | false           |
    Then the user's ssh receives these launches:
      | argv                                                                                                                |
      | -o BatchMode=yes -o StrictHostKeyChecking=yes -o SendEnv=GIT_PROTOCOL git@127.0.0.1 git-upload-pack 'acme/sshp.git' |
    Then the git host receives no request
    Then the project scope has no installed plugins

  Scenario: Installing a plugin with a git that prints nothing says how to see the failed command
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given pi runs with a git that fails and prints nothing
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                        | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed |         | project |       |                  | git clone --depth failed: no-stderr, exit code 1, git exited with code 1 and printed no error output. To see the git command that failed, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1. Then run the command again. | false           |
    Then the git host receives no request
    Then the project scope has no installed plugins

  Scenario Outline: Installing a url-source plugin whose git host <refusal> fails as <reason> and shows git's answer
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host <refusal> for the plugin "urlp"
    When the user runs "/claude:plugin install urlp@gits --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons  | scope   | leaks | rollback partial | cause chain   | cause truncated |
      | gits             | project           | urlp@gits | urlp | failed | <reason> | project |       |                  | <cause chain> | false           |
    Then the project scope has no installed plugins

    Examples:
      | refusal                                               | reason                  | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
      | answers 404                                           | source missing          | git clone --depth failed: repository-not-found, exit code 128, git printed: Cloning into 'mirror-{clone key}'...; fatal: repository 'https://{git host}/acme/urlp.git/' not found                                                                                                                                                                                                                                                                                                                                                                                                                                  |
      | drops the connection                                  | network unreachable     | git clone --depth failed: network, exit code 128, git printed: Cloning into 'mirror-{clone key}'...; fatal: unable to access 'https://{git host}/acme/urlp.git/': {dropped connection error}                                                                                                                                                                                                                                                                                                                                                                                                                       |
      | requires the user "alice" with the password "pw-word" | authentication required | git clone --depth failed: https-auth, exit code 128, HTTPS authentication with {git host} failed. Make sure that your git credential helper has a valid credential for {git host}, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds., git printed: Cloning into 'mirror-{clone key}'...; fatal: could not read Username for 'https://{git host}': terminal prompts disabled |
