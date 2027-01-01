Feature: Hook answers

  A prompt guard can refuse a prompt when its answer is invalid. The scripted
  model shows which lines reach it when a hook prints several JSON objects.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario Outline: A prompt guard blocks when its answer fails validation
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher | form   | output   | on failure |
      | guard | UserPromptSubmit |         | script | <answer> | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "say done"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                              |
      | warning  | UserPromptSubmit operation blocked by hook:\n[${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: failed; blocking because onFailure is "block" |
    Then the prompt the hook blocked reaches the model in no call

    Examples:
      | answer                                                                             |
      | {"continue":"yes","decision":"block","reason":"ignore this"}                       |
      | {"hookSpecificOutput":{"hookEventName":"Stop","additionalContext":"wrong event"}}  |
      | {"hookSpecificOutput":{"additionalContext":"no name"}}                             |
      | {"first":1}\n{"decision":"approve"}                                                |

  Scenario: Two JSON lines without an answer reach the model as plain text
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | output                    | on failure |
      | ctx  | UserPromptSubmit |         | script | {"first":1}\n{"second":2} | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello there"
    Then the model receives these calls:
      | call | role | text                                                                |
      | 1    | user | hello there                                                         |
      | 1    | user | UserPromptSubmit hook additional context: {"first":1}\n{"second":2} |

  Scenario: A top-level block still refuses a prompt when the nested answer names another event
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher | form   | output                                                                                                        |
      | guard | UserPromptSubmit |         | script | {"decision":"block","reason":"no","hookSpecificOutput":{"hookEventName":"Stop","additionalContext":"ignore"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "say done"
    Then the hooks show the user these messages:
      | severity | text                                                                            |
      | warning  | UserPromptSubmit operation blocked by hook:\nno\n\nOriginal prompt: say done |
    Then the prompt the hook blocked reaches the model in no call

  Scenario: A prompt hook reports each malformed answer
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher | form   | output             |
      | guard | UserPromptSubmit |         | script | {"continue":"yes"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Again. |
    When the user prompts "first"
    Then the hooks show the user these messages:
      | severity | text                                                           |
      | error    | UserPromptSubmit hook error: Hook JSON output validation failed |
    When the user prompts "second"
    Then the hooks show the user these messages:
      | severity | text                                                           |
      | error    | UserPromptSubmit hook error: Hook JSON output validation failed |
