Feature: Hook agent offline

  Only a live prompt in a trusted scope can reach the installed agent check.
  Local models and the installed companion record requests through shutdown.

  Background:
    Given the marketplace "witness" is published as a dir source
    Given the marketplace "witness" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
    Given the published plugin "audit" of the marketplace "witness" has these hooks, each recording its runs:
      | name    | event            | matcher | type   | prompt                 | model                 |
      | inspect | UserPromptSubmit |         | agent  | [[offline]] $ARGUMENTS | faux/faux-1           |
      | review  | UserPromptSubmit |         | prompt | Review $ARGUMENTS      | faux/claude-haiku-5-5 |
      | start   | SessionStart     |         | agent  | [[offline]] $ARGUMENTS | faux/faux-1           |
      | end     | SessionEnd       |         | agent  | [[offline]] $ARGUMENTS | faux/faux-1           |
      | switch  | PostModelSwitch  |         | agent  | [[offline]] $ARGUMENTS | faux/faux-1           |

  Rule: Commands and session changes need no check

    Background:
      Given the marketplace "witness" is added to the user scope
      Given the user has run "/claude:plugin install audit@witness --scope user", which warned
      Given the marketplace "tools" is published as a dir source
      Given the marketplace "tools" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the marketplace "tools" is added to the project scope
      Given the user has run "/claude:plugin install demo@tools --scope project"
      Given the isolated session arms both checks before a "trusted" load
      Given pi offers the session and prompt hook models

    Scenario Outline: Protected operations finish without an agent call
      When the user runs "/claude:plugin <operation> --scope project"
      Then the isolated operation reports "<result>" for "demo@tools" with reload "<reload>"
      When the user closes pi without another turn
      Then the agent hooks have no child activity
      Then both model ledgers are empty
      Then the installation record of the user scope holds these plugins:
        | id            | version | enabled |
        | audit@witness | 1.0.0   | true    |

      Examples:
        | operation                | result      | reload |
        | list                     | installed   | false  |
        | info demo@tools          | details     | false  |
        | uninstall demo@tools     | uninstalled | true   |
        | marketplace remove tools | removed     | true   |

    Scenario: A non-autoapply load closes without an evaluation
      When the user closes pi without another turn
      Then the agent hooks have no child activity
      Then both model ledgers are empty
      Then the installation record of the user scope holds these plugins:
        | id            | version | enabled |
        | audit@witness | 1.0.0   | true    |

    Scenario: Reload and synthetic resume do not submit saved data
      Given the scripted model plays these steps:
        | reply |
        | Done. |
      When the user switches the model to "claude-opus-4-6" and prompts "baseline"
      Then the model receives these calls:
        | call | role | text     |
        | 1    | user | baseline |
      Then pi returns these model replies:
        | reply |
        | Done. |
      Then the complete model ledgers contain these requests:
        | ledger  | model                 | index | overflow |
        | session | faux/claude-opus-4-6  | 0     | false    |
        | hook    | faux/claude-haiku-5-5 | 0     | false    |
      Then the isolated check received one live prompt "baseline"
      When the user continues the saved session on its restored model
      Then the session reports no results
      Then pi's model is "faux/claude-opus-4-6"
      When the user reloads pi
      Then the session reports no results
      When the user closes pi without another turn
      Then the complete model ledgers contain these requests:
        | ledger  | model                 | index | overflow |
        | session | faux/claude-opus-4-6  | 0     | false    |
        | hook    | faux/claude-haiku-5-5 | 0     | false    |
      Then the isolated check received one live prompt "baseline"

  Rule: The project needs trust

    Background:
      Given the marketplace "witness" is added to the project scope
      Given the user has run "/claude:plugin install audit@witness --scope project", which warned

    Scenario: An untrusted project cannot supply an agent check
      Given the isolated session arms both checks before a "refused" load
      Given the scripted model plays these steps:
        | reply |
        | Done. |
      When the user prompts "private-event"
      Then the model receives these calls:
        | call | role | text          |
        | 1    | user | private-event |
      Then pi returns these model replies:
        | reply |
        | Done. |
      Then the hooks show the user no messages
      When the user closes pi without another turn
      Then the agent hooks have no child activity
      Then the complete model ledgers contain these requests:
        | ledger  | model       | index | overflow |
        | session | faux/faux-1 | 0     | false    |

    Scenario: A trusted live turn starts exactly one check
      Given the isolated session arms both checks before a "trusted" load
      Given the scripted model plays these steps:
        | reply |
        | Done. |
      When the user prompts "private-event"
      Then the model receives these calls:
        | call | role | text          |
        | 1    | user | private-event |
      Then pi returns these model replies:
        | reply |
        | Done. |
      Then the hooks show the user no messages
      When the user closes pi without another turn
      Then the complete model ledgers contain these requests:
        | ledger  | model                 | index | overflow |
        | session | faux/faux-1           | 0     | false    |
        | hook    | faux/claude-haiku-5-5 | 0     | false    |
      Then the isolated check received one live prompt "private-event"
