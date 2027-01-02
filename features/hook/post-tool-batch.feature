Feature: Hook post tool batch

  A scripted model calls two tools in one message. A plugin records each result
  and can add context or stop the run before the next model call.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: One batch hook sees both results and adds context to the next model call
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event         | matcher | form   | output                                                                                         |
      | post  | PostToolUse   | Bash    | script |                                                                                                |
      | batch | PostToolBatch |         | script | {"hookSpecificOutput":{"hookEventName":"PostToolBatch","additionalContext":"compare results"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model requests these tools in one message and then replies "Done.":
      | tool | arguments                |
      | bash | {"command":"printf one"} |
      | bash | {"command":"printf two"} |
    When the user prompts "run both"
    Then one hook with hook event name "PostToolBatch" records these tool calls with each original tool use id:
      | tool name | tool input               | tool response |
      | Bash      | {"command":"printf one"} | one           |
      | Bash      | {"command":"printf two"} | two           |
    Then the model receives these calls:
      | call | role        | text                                                                             |
      | 1    | user        | run both                                                                         |
      | 2    | user        | run both                                                                         |
      | 2    | assistant   | tool call bash {"command":"printf one"}\ntool call bash {"command":"printf two"} |
      | 2    | tool result | bash returned: one                                                               |
      | 2    | tool result | bash returned: two                                                               |
      | 2    | user        | PostToolBatch hook additional context: compare results                           |

  Scenario Outline: A batch hook stops the next model call and shows its reason with <answer>
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event         | matcher | form   | output   | stderr   | exit code |
      | batch | PostToolBatch |         | script | <output> | <stderr> | <exit>    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"printf one"} |
      |       | bash | {"command":"printf two"} |
    When the user prompts "run one" and a hook stops the run
    Then the hooks show the user these messages:
      | severity | text                          |
      | warning  | PostToolBatch: check the file |
    Then the model receives these calls:
      | call | role | text    |
      | 1    | user | run one |

    When the user prompts "continue" and a hook stops the run
    Then the hooks show the user these messages:
      | severity | text                          |
      | warning  | PostToolBatch: check the file |
    Then the model receives these calls:
      | call | role        | text                                    |
      | 2    | user        | run one                                 |
      | 2    | assistant   | tool call bash {"command":"printf one"} |
      | 2    | tool result | bash returned: one                      |
      | 2    | user        | PostToolBatch: check the file           |
      | 2    | assistant   |                                         |
      | 2    | user        | continue                                |

    Examples:
      | answer         | output                                           | stderr         | exit |
      | a block        | {"decision":"block","reason":"check the file"}   |                | 0    |
      | continue false | {"continue":false,"stopReason":"check the file"} |                | 0    |
      | exit code 2    |                                                  | check the file | 2    |

  Scenario: Only the active skill receives the batch of tool results
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with these hooks, each recording its runs:
      | name  | event         | matcher |
      | post  | PostToolUse   | Bash    |
      | batch | PostToolBatch |         |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "other" with these hooks, each recording its runs:
      | name   | event         | matcher | form   | exit code | stderr           |
      | unused | PostToolBatch |         | script | 2         | Unexpected batch |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model requests these tools in one message and then replies "Done.":
      | tool | arguments                |
      | bash | {"command":"printf one"} |
      | bash | {"command":"printf two"} |
    When the user prompts "/skill:demo-review"
    Then one hook with hook event name "PostToolBatch" records these tool calls with each original tool use id:
      | tool name | tool input               | tool response |
      | Bash      | {"command":"printf one"} | one           |
      | Bash      | {"command":"printf two"} | two           |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |
