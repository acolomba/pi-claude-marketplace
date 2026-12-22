Feature: Hook agent limits

  The parent shares slots across both kinds of checks and accepts only timely answers.
  The installed companion and scripted models let each reply wait for its own release.

  Scenario: A prompt and agent batch shares twelve slots
    Given pi holds the replies for twelve prompt checks and four agent checks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher | type   | prompt                | model       | timeout |
      | rule1  | PreToolUse | Bash    | prompt | [[rule1]] $ARGUMENTS  | faux/rule1  | 45      |
      | rule2  | PreToolUse | Bash    | agent  | [[rule2]] $ARGUMENTS  | faux/rule2  | 45      |
      | rule3  | PreToolUse | Bash    | prompt | [[rule3]] $ARGUMENTS  | faux/rule3  | 45      |
      | rule4  | PreToolUse | Bash    | prompt | [[rule4]] $ARGUMENTS  | faux/rule4  | 45      |
      | rule5  | PreToolUse | Bash    | prompt | [[rule5]] $ARGUMENTS  | faux/rule5  | 45      |
      | rule6  | PreToolUse | Bash    | agent  | [[rule6]] $ARGUMENTS  | faux/rule6  | 45      |
      | rule7  | PreToolUse | Bash    | prompt | [[rule7]] $ARGUMENTS  | faux/rule7  | 45      |
      | rule8  | PreToolUse | Bash    | prompt | [[rule8]] $ARGUMENTS  | faux/rule8  | 45      |
      | rule9  | PreToolUse | Bash    | prompt | [[rule9]] $ARGUMENTS  | faux/rule9  | 45      |
      | rule10 | PreToolUse | Bash    | agent  | [[rule10]] $ARGUMENTS | faux/rule10 | 45      |
      | rule11 | PreToolUse | Bash    | prompt | [[rule11]] $ARGUMENTS | faux/rule11 | 45      |
      | rule12 | PreToolUse | Bash    | prompt | [[rule12]] $ARGUMENTS | faux/rule12 | 45      |
      | rule13 | PreToolUse | Bash    | prompt | [[rule13]] $ARGUMENTS | faux/rule13 | 45      |
      | rule14 | PreToolUse | Bash    | agent  | [[rule14]] $ARGUMENTS | faux/rule14 | 45      |
      | rule15 | PreToolUse | Bash    | prompt | [[rule15]] $ARGUMENTS | faux/rule15 | 45      |
      | rule16 | PreToolUse | Bash    | prompt | [[rule16]] $ARGUMENTS | faux/rule16 | 45      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                   |
      |       | bash | {"command":"echo ran >> marker && echo ok"} |
      | Done. |      |                                             |
    When the user prompts "run all checks" and releases one of twelve checks before releasing the rest
    Then the model receives these calls:
      | call | role        | text                                                       |
      | 1    | user        | run all checks                                             |
      | 2    | user        | run all checks                                             |
      | 2    | assistant   | tool call bash {"command":"echo ran >> marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                        |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the first 16 mixed checks each finish once with a peak of 12

  Scenario: Concurrent checks keep their own answers
    Given pi holds two agent checks for each command and the first check refuses "touch blocked"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher | type  | prompt                | if            |
      | first  | PreToolUse | Bash    | agent | [[first]] $ARGUMENTS  | Bash(touch *) |
      | second | PreToolUse | Bash    | agent | [[second]] $ARGUMENTS | Bash(touch *) |
      | third  | PreToolUse | Bash    | agent | [[third]] $ARGUMENTS  | Bash(echo *)  |
      | fourth | PreToolUse | Bash    | agent | [[fourth]] $ARGUMENTS | Bash(echo *)  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                    |
      |       | bash | {"command":"touch blocked"}                  |
      |       | bash | {"command":"echo yes >> allowed && echo ok"} |
      | Done. |      |                                              |
    When the user prompts "run both commands" and releases each pair of agent checks in reverse order
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | run both commands                                                             |
      | 2    | user        | run both commands                                                             |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                                    |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: First command refused. |
      | 3    | user        | run both commands                                                             |
      | 3    | assistant   | tool call bash {"command":"touch blocked"}                                    |
      | 3    | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: First command refused. |
      | 3    | assistant   | tool call bash {"command":"echo yes >> allowed && echo ok"}                   |
      | 3    | tool result | bash returned: ok\n                                                           |
    Then the project has no file "blocked" after a tool hook
    Then the project file "allowed" has the text "yes\n" after a tool hook
    Then the four agent replies arrive in this order:
      | rule   | command                        |
      | second | touch blocked                  |
      | first  | touch blocked                  |
      | fourth | echo yes >> allowed && echo ok |
      | third  | echo yes >> allowed && echo ok |

  Scenario: Removing the plugin abandons its waiting check
    Given pi holds the replies for twelve prompt checks and four agent checks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher | type   | prompt                | model       | timeout |
      | rule1  | PreToolUse | Bash    | prompt | [[rule1]] $ARGUMENTS  | faux/rule1  | 45      |
      | rule2  | PreToolUse | Bash    | agent  | [[rule2]] $ARGUMENTS  | faux/rule2  | 45      |
      | rule3  | PreToolUse | Bash    | prompt | [[rule3]] $ARGUMENTS  | faux/rule3  | 45      |
      | rule4  | PreToolUse | Bash    | prompt | [[rule4]] $ARGUMENTS  | faux/rule4  | 45      |
      | rule5  | PreToolUse | Bash    | prompt | [[rule5]] $ARGUMENTS  | faux/rule5  | 45      |
      | rule6  | PreToolUse | Bash    | agent  | [[rule6]] $ARGUMENTS  | faux/rule6  | 45      |
      | rule7  | PreToolUse | Bash    | prompt | [[rule7]] $ARGUMENTS  | faux/rule7  | 45      |
      | rule8  | PreToolUse | Bash    | prompt | [[rule8]] $ARGUMENTS  | faux/rule8  | 45      |
      | rule9  | PreToolUse | Bash    | prompt | [[rule9]] $ARGUMENTS  | faux/rule9  | 45      |
      | rule10 | PreToolUse | Bash    | agent  | [[rule10]] $ARGUMENTS | faux/rule10 | 45      |
      | rule11 | PreToolUse | Bash    | prompt | [[rule11]] $ARGUMENTS | faux/rule11 | 45      |
      | rule12 | PreToolUse | Bash    | prompt | [[rule12]] $ARGUMENTS | faux/rule12 | 45      |
      | rule13 | PreToolUse | Bash    | prompt | [[rule13]] $ARGUMENTS | faux/rule13 | 45      |
      | rule14 | PreToolUse | Bash    | agent  | [[rule14]] $ARGUMENTS | faux/rule14 | 45      |
      | rule15 | PreToolUse | Bash    | prompt | [[rule15]] $ARGUMENTS | faux/rule15 | 45      |
      | rule16 | PreToolUse | Bash    | prompt | [[rule16]] $ARGUMENTS | faux/rule16 | 45      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                   |
      |       | bash | {"command":"echo ran >> marker && echo ok"} |
      | Done. |      |                                             |
    When the user prompts "remove the plugin" and runs "/claude:plugin uninstall demo@fixtures --scope project" while the first twelve checks wait
    Then the model receives these calls:
      | call | role        | text                                                       |
      | 1    | user        | remove the plugin                                          |
      | 2    | user        | remove the plugin                                          |
      | 2    | assistant   | tool call bash {"command":"echo ran >> marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                        |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the first 12 mixed checks each finish once with a peak of 12
