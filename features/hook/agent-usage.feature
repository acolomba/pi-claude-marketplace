Feature: Hook agent usage

  Pi records the child's usage once in the session that requested it.
  Scripted models supply known token counts and a real companion records the total.

  Scenario: A child that inspects a file records one aggregate in its parent
    Given pi saves the parent of an agent check with the model set "session"
    Given the project holds the file "policy.txt" with the text "private-file" for a tool hook
    Given the agent hook "private" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                       | context tokens |
      |       | read              | {"path":"policy.txt"}                           | 111            |
      |       | structured_output | {"value":{"ok":true,"reason":"private-answer"}} | 222            |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | type  | prompt                 | model       |
      | private | PreToolUse | Bash    | agent | [[private]] $ARGUMENTS | faux/faux-1 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                   | context tokens |
      |       | bash | {"command":"echo ran >> marker && echo ok"} | 201            |
      | Done. |      |                                             | 302            |
    When the user prompts "record the inspection"
    Then the model receives these calls:
      | call | role        | text                                                       |
      | 1    | user        | record the inspection                                      |
      | 2    | user        | record the inspection                                      |
      | 2    | assistant   | tool call bash {"command":"echo ran >> marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                        |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then pi's model is "faux/faux-1"
    Then the saved parent records 503 main tokens and these terminal charges:
      | kind  | model       | status    | calls | input |
      | agent | faux/faux-1 | completed | 2     | 333   |

  Scenario: The parent accounts for a failed child once
    Given pi saves the parent of an agent check with the model set "session"
    Given the project holds the file "policy.txt" with the text "private-file" for a tool hook
    Given the agent hook "private" on "faux/faux-1" plays these steps:
      | reply | tool | arguments             | context tokens | error           |
      |       | read | {"path":"policy.txt"} | 111            |                 |
      |       |      |                       |                | private-failure |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | type  | prompt                 | model       |
      | private | PreToolUse | Bash    | agent | [[private]] $ARGUMENTS | faux/faux-1 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                   | context tokens |
      |       | bash | {"command":"echo ran >> marker && echo ok"} | 201            |
      | Done. |      |                                             | 302            |
    When the user prompts "record the failure"
    Then the model receives these calls:
      | call | role        | text                                                       |
      | 1    | user        | record the failure                                         |
      | 2    | user        | record the failure                                         |
      | 2    | assistant   | tool call bash {"command":"echo ran >> marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                        |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then pi's model is "faux/faux-1"
    Then the saved parent records 503 main tokens and these terminal charges:
      | kind  | model       | status | calls | input |
      | agent | faux/faux-1 | failed | 2     | 111   |

  Scenario: The parent accounts for a check that is cancelled at its tool limit once
    Given pi saves the parent of an agent check with the model set "session"
    Given the project holds the file "proof.txt" with the text "evidence" for a tool hook
    Given the agent hook "private" reads "proof.txt" 50 times and then refuses because "The evidence disagrees."
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | type  | prompt                 | model       |
      | private | PreToolUse | Bash    | agent | [[private]] $ARGUMENTS | faux/faux-1 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                   | context tokens |
      |       | bash | {"command":"echo ran >> marker && echo ok"} | 201            |
      | Done. |      |                                             | 302            |
    When the user prompts "record the cancellation"
    Then the model receives these calls:
      | call | role        | text                                                       |
      | 1    | user        | record the cancellation                                    |
      | 2    | user        | record the cancellation                                    |
      | 2    | assistant   | tool call bash {"command":"echo ran >> marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                        |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                        |
      | info     | PreToolUse:Bash hook error: demo@fixtures agent hook: The agent reached its tool limit. The hook did not check this action. |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the saved parent records 503 main tokens and one charge for the agent hook "private", cancelled after 51 tool calls

  Scenario: A prompt sibling and an agent each report their own usage
    Given pi saves the parent of an agent check with the model set "session"
    Given the agent hook "private" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                       | context tokens |
      |       | structured_output | {"value":{"ok":true,"reason":"private-answer"}} | 222            |
    Given the prompt hook model "faux/faux-1" plays these steps:
      | reply       | context tokens |
      | {"ok":true} | 333            |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | type   | prompt                    | model       |
      | private | PreToolUse | Bash    | agent  | [[private]] $ARGUMENTS    | faux/faux-1 |
      | inline  | PreToolUse | Bash    | prompt | private-policy $ARGUMENTS | faux/faux-1 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                   | context tokens |
      |       | bash | {"command":"echo ran >> marker && echo ok"} | 201            |
      | Done. |      |                                             | 302            |
    When the user prompts "record both checks"
    Then the model receives these calls:
      | call | role        | text                                                       |
      | 1    | user        | record both checks                                         |
      | 2    | user        | record both checks                                         |
      | 2    | assistant   | tool call bash {"command":"echo ran >> marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                        |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then pi's model is "faux/faux-1"
    Then the saved parent records 503 main tokens and these terminal charges:
      | kind   | model       | status    | calls | input |
      | agent  | faux/faux-1 | completed | 1     | 222   |
      | prompt | faux/faux-1 | completed | 1     | 333   |

  Scenario: An unmatched child adds no charge
    Given pi saves the parent of an agent check with the model set "session"
    Given the agent hook "private" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                       | context tokens |
      |       | structured_output | {"value":{"ok":true,"reason":"private-answer"}} | 222            |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | type  | prompt                 | model       |
      | private | PreToolUse | Edit    | agent | [[private]] $ARGUMENTS | faux/faux-1 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                   | context tokens |
      |       | bash | {"command":"echo ran >> marker && echo ok"} | 201            |
      | Done. |      |                                             | 302            |
    When the user prompts "record only the parent"
    Then the model receives these calls:
      | call | role        | text                                                       |
      | 1    | user        | record only the parent                                     |
      | 2    | user        | record only the parent                                     |
      | 2    | assistant   | tool call bash {"command":"echo ran >> marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                        |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then pi's model is "faux/faux-1"
    Then the saved parent records 503 main tokens and these terminal charges:
      | kind | model | status | calls | input |

  Scenario Outline: The check uses the requested model without switching the session
    Given pi saves the parent of an agent check with the model set "<models>"
    Given the agent hook "private" on "<selected>" plays these steps:
      | reply | tool              | arguments                                       | context tokens |
      |       | structured_output | {"value":{"ok":true,"reason":"private-answer"}} | 222            |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | type  | prompt                 | model       |
      | private | PreToolUse | Bash    | agent | [[private]] $ARGUMENTS | <requested> |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                   | context tokens |
      |       | bash | {"command":"echo ran >> marker && echo ok"} | 201            |
      | Done. |      |                                             | 302            |
    When the user prompts "record <case>"
    Then the model receives these calls:
      | call | role        | text                                                       |
      | 1    | user        | record <case>                                              |
      | 2    | user        | record <case>                                              |
      | 2    | assistant   | tool call bash {"command":"echo ran >> marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                        |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then pi's model is "faux/faux-1"
    Then the saved parent records 503 main tokens and these terminal charges:
      | kind  | model      | status    | calls | input |
      | agent | <selected> | completed | 1     | 222   |

    Examples:
      | case            | models  | requested   | selected              |
      | keyed haiku     | family  |             | faux/claude-haiku-5-5 |
      | explicit model  | family  | faux/faux-1 | faux/faux-1           |
      | explicit family | family  | opus        | faux/claude-opus-5-5  |
      | no haiku        | session |             | faux/faux-1           |
