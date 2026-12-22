Feature: Hook agent failures

  When a child cannot check a rule, the user can proceed.
  A local scripted model supplies malformed answers, a correction and a provider error.

  Background:
    Given pi runs the scripted agent hook companion with debug logging
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PreToolUse": [{
            "matcher": "Bash",
            "hooks": [{
              "type": "agent",
              "prompt": "[[check]] private-rule $ARGUMENTS",
              "model": "faux/faux-1",
              "onFailure": "block",
              "timeout": 30
            }]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi

  Scenario Outline: An unusable agent answer leaves the action unchecked
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply        | tool   | arguments   |
      | <text>       | <tool> | <arguments> |
      | private-peer |        |             |
      | private-peer |        |             |
    Given the scripted model plays these steps:
      | reply | tool | arguments                                          |
      |       | bash | {"command":"printf ran >> marker && printf ready"} |
      | Done. |      |                                                    |
    When the user prompts "run the action"
    Then the model receives these calls:
      | call | role        | text                                                              |
      | 1    | user        | run the action                                                    |
      | 2    | user        | run the action                                                    |
      | 2    | assistant   | tool call bash {"command":"printf ran >> marker && printf ready"} |
      | 2    | tool result | bash returned: ready                                              |
    Then the project file "marker" has the text "ran" after a tool hook
    Then pi reports a bash success after the agent check and replies "Done."
    Then the prompt hook models receive no calls
    Then the hooks show the user these messages:
      | severity | text                                                                                                                |
      | info     | PreToolUse:Bash hook error: demo@fixtures agent hook: The agent request failed. The hook did not check this action. |
    Then the agent check logs only "delegate" and keeps its private data out of the parent session

    Examples:
      | text                                 | tool              | arguments                                        |
      | {"ok":false,"reason":"private-peer"} |                   |                                                  |
      |                                      | structured_output | {"ok":false,"reason":"private-peer"}             |
      |                                      | structured_output | {"value":{"ok":"false","reason":"private-peer"}} |
      |                                      | structured_output | {"value":{"ok":false,"reason":9}}                |
      | private-peer                         |                   |                                                  |

  Scenario: A corrected wrapped reply is the only verdict
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                          |
      |       | structured_output | {"ok":true}                                        |
      |       | structured_output | {"value":{"ok":false,"reason":"Wait for review."}} |
    Given the scripted model plays these steps:
      | reply | tool | arguments                                          |
      |       | bash | {"command":"printf ran >> marker && printf ready"} |
      | Done. |      |                                                    |
    When the user prompts "run the action"
    Then the model receives these calls:
      | call | role        | text                                                                    |
      | 1    | user        | run the action                                                          |
      | 2    | user        | run the action                                                          |
      | 2    | assistant   | tool call bash {"command":"printf ran >> marker && printf ready"}       |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: Wait for review. |
    Then the project has no file "marker" after a tool hook
    Then pi reports a bash failure after the agent check and replies "Done."
    Then the prompt hook models receive no calls
    Then the hooks show the user no messages
    Then the agent check corrects its invalid answer in the same child without a failure log

  Scenario: A failing child keeps its diagnostics private
    Given the project holds the file "notes" with the text "private-file" for a tool hook
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool | arguments        | error            |
      |       | read | {"path":"notes"} |                  |
      |       |      |                  | private-provider |
    Given the scripted model plays these steps:
      | reply | tool | arguments                                          |
      |       | bash | {"command":"printf ran >> marker && printf ready"} |
      | Done. |      |                                                    |
    When the user prompts "run the action"
    Then the model receives these calls:
      | call | role        | text                                                              |
      | 1    | user        | run the action                                                    |
      | 2    | user        | run the action                                                    |
      | 2    | assistant   | tool call bash {"command":"printf ran >> marker && printf ready"} |
      | 2    | tool result | bash returned: ready                                              |
    Then the project file "marker" has the text "ran" after a tool hook
    Then pi reports a bash success after the agent check and replies "Done."
    Then the prompt hook models receive no calls
    Then the hooks show the user these messages:
      | severity | text                                                                                                                |
      | info     | PreToolUse:Bash hook error: demo@fixtures agent hook: The agent request failed. The hook did not check this action. |
    Then the agent check logs only "delegate" and keeps its private data out of the parent session
    Then the agent check asks the model again with the file result
