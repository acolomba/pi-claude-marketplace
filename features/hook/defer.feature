Feature: Hook defer

  A headless session can stop at a tool call without running it. A sibling tool may finish first.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event      | matcher | form   | output                                                                                                                |
      | hold | PreToolUse | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"defer","permissionDecisionReason":"later"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi

  Scenario: A headless run stops before the deferred call
    Given the scripted model plays these steps:
      | reply | tool | arguments                            |
      |       | bash | {"command":"echo changed > out.txt"} |
    When the user prompts "write notes"
    Then the project has no file "out.txt"
    Then the model receives these calls:
      | call | role | text        |
      | 1    | user | write notes |

  Scenario: A deferred call ends a headless run even when a sibling tool completes
    Given the scripted model requests these tools in one message:
      | tool  | arguments                               |
      | write | {"path":"notes.txt","content":"Notes."} |
      | bash  | {"command":"echo changed > out.txt"}    |
    When the user prompts "run both" and a hook stops the run
    Then the project file "notes.txt" has the text "Notes." after a tool hook
    Then the project has no file "out.txt"
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | run both |
