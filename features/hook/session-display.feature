Feature: Hook session display

  Hooks can name the session and show the user what they are waiting for.
  Recording scripts and a scripted model stand in for the plugin and model.

  Scenario: The terminal shows status during a hook and sends its notifications once
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher | form   | waits | status message  | output                                         |
      | check | UserPromptSubmit |         | script | true  | Checking styles | {"terminalSequence":"\u001b]0;Checks\u0007\u001b]9;Ready\u0007\u0007"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the user has started pi in the terminal with the scripted model
    When the user types "hello" in pi's terminal and releases the hook "check" when "Checking styles" appears
    Then the hook sets the terminal title to "Checks", sends "Ready" and rings the bell once
    Then pi's terminal shows none of these texts:
      | text            |
      | Checking styles |

  Scenario: The first prompt sees the title a startup hook gave the session
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher | form   | output                                                                            |
      | title | SessionStart     | startup | script | {"hookSpecificOutput":{"hookEventName":"SessionStart","sessionTitle":"Planning"}} |
      | view  | UserPromptSubmit |         | script |                                                                                   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started pi again in a new session
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello"
    Then the prompt hook reads the session title "Planning"

  Scenario: A prompt hook renames the session for the following prompt
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher | form   | output                                                                               |
      | title | UserPromptSubmit |         | script | {"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","sessionTitle":"Review"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | One.  |
      | Two.  |
    Given the user has prompted "first"
    When the user prompts "next"
    Then the prompt hook reads the session title "Review"
