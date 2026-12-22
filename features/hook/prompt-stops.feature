Feature: Hook prompt stops

  A prompt hook can ask Pi to continue until a condition holds or the user needs to take over.
  Separate scripted models answer the user and check the conversation at each stop.

  Background:
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event | matcher | type   | prompt                       |
      | finish | Stop  |         | prompt | Check completion: $ARGUMENTS |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi

  Scenario: A Stop denial continues once with the original rule and reason
    Given the scripted model plays these steps:
      | reply     |
      | Draft.    |
      | Finished. |
    Given the prompt hook model "faux/claude-haiku-5-5" plays these steps:
      | reply                              |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":true}                        |
    When the user prompts "finish the report" and the stop hooks continue the run
    Then the stop prompt "Check completion: $ARGUMENTS" checks these replies and returns this feedback:
      | reply     | stop hook active | feedback                                                        |
      | Draft.    | false            | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Finished. | true             |                                                                 |
    Then pi returns these model replies:
      | reply     |
      | Draft.    |
      | Finished. |
    Then the stop override cap notice count is 0

  Scenario: An impossible Stop condition ends the turn
    Given the scripted model plays these steps:
      | reply  |
      | Draft. |
    Given the prompt hook model "faux/claude-haiku-5-5" plays these steps:
      | reply                                                 |
      | {"ok":false,"reason":"Impossible.","impossible":true} |
    When the user prompts "finish the report"
    Then the stop prompt "Check completion: $ARGUMENTS" checks these replies and returns this feedback:
      | reply  | stop hook active | feedback |
      | Draft. | false            |          |
    Then pi returns these model replies:
      | reply  |
      | Draft. |
    Then the stop override cap notice count is 0

  Scenario: A met Stop condition settles without feedback
    Given the scripted model plays these steps:
      | reply     |
      | Finished. |
    Given the prompt hook model "faux/claude-haiku-5-5" plays these steps:
      | reply       |
      | {"ok":true} |
    When the user prompts "finish the report"
    Then the stop prompt "Check completion: $ARGUMENTS" checks these replies and returns this feedback:
      | reply     | stop hook active | feedback |
      | Finished. | false            |          |
    Then pi returns these model replies:
      | reply     |
      | Finished. |
    Then the stop override cap notice count is 0

  Scenario: A ninth Stop denial reaches the continuation cap
    Given the scripted model plays these steps:
      | reply    |
      | Draft 1. |
      | Draft 2. |
      | Draft 3. |
      | Draft 4. |
      | Draft 5. |
      | Draft 6. |
      | Draft 7. |
      | Draft 8. |
      | Draft 9. |
    Given the prompt hook model "faux/claude-haiku-5-5" plays these steps:
      | reply                              |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":false,"reason":"Try again."} |
      | {"ok":false,"reason":"Try again."} |
    When the user prompts "finish the report" and the stop hooks continue the run
    Then the stop prompt "Check completion: $ARGUMENTS" checks these replies and returns this feedback:
      | reply    | stop hook active | feedback                                                        |
      | Draft 1. | false            | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Draft 2. | true             | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Draft 3. | true             | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Draft 4. | true             | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Draft 5. | true             | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Draft 6. | true             | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Draft 7. | true             | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Draft 8. | true             | Stop hook feedback:\n[Check completion: $ARGUMENTS]: Try again. |
      | Draft 9. | true             |                                                                 |
    Then pi returns these model replies:
      | reply    |
      | Draft 1. |
      | Draft 2. |
      | Draft 3. |
      | Draft 4. |
      | Draft 5. |
      | Draft 6. |
      | Draft 7. |
      | Draft 8. |
      | Draft 9. |
    Then the stop override cap notice count is 1
