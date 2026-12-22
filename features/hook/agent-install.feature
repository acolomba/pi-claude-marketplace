Feature: Hook agent install

  A check that an agent runs needs pi-subagents. Pi names the missing extension
  after an install, and the installed check starts once the extension loads.
  The scenarios use a local marketplace, scripted models, and a cached pi-subagents.

  Scenario: An agent-only plugin needs pi-subagents without partial consent
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type  | prompt           |
      | check | PreToolUse | Bash    | agent | Check $ARGUMENTS |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                   |
      | marketplace details autoupdate | false                                         |
      | marketplace name               | fixtures                                      |
      | marketplace scope              | project                                       |
      | needs reload                   | false                                         |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}]     |
      | plugin components resolved     | true                                          |
      | plugin components skills       | demo-skill                                    |
      | plugin id                      | demo@fixtures                                 |
      | plugin name                    | demo                                          |
      | plugin reasons                 |                                               |
      | plugin requires                | [{"companion":"pi-subagents","missing":true}] |
      | plugin status                  | available                                     |
      | plugin version                 | 1.0.0                                         |
      | severity                       | info                                          |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-subagents | project | 1.0.0   |

  Scenario: A missing companion leaves the action unchecked
    Given pi runs with the scripted model
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                   |
      |       | structured_output | {"value":{"ok":false,"reason":"No files."}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type  | prompt               | model       | timeout |
      | check | PreToolUse | Bash    | agent | [[check]] $ARGUMENTS | faux/faux-1 | 30      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the user has reloaded pi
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
    Then the hooks show the user no messages
    Then the installed agent checks have these outcomes:
      | check | model | outcome         | child calls |
      |       |       | no pi-subagents | 0           |
    Then the prompt hook models receive no calls

  Scenario: Loading the companion activates the staged check
    Given pi runs with the scripted model
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                   |
      |       | structured_output | {"value":{"ok":false,"reason":"No files."}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type  | prompt               | model       | timeout |
      | check | PreToolUse | Bash    | agent | [[check]] $ARGUMENTS | faux/faux-1 | 30      |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has reloaded pi
    Given the installation record bytes of the user scope are remembered
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"echo hello"}    |
      | Done. |      |                             |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "say hello"
    Then the model receives these calls:
      | call | role        | text                                    |
      | 1    | user        | say hello                               |
      | 2    | user        | say hello                               |
      | 2    | assistant   | tool call bash {"command":"echo hello"} |
      | 2    | tool result | bash returned: hello\n                  |
    When the user adds pi-subagents to pi's settings
    When the user reloads pi
    Then the session reports no results
    When the user runs "/claude:plugin list --scope user"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures --scope user"
    Then the result has these fields:
      | kind                           | plugin-info                                   |
      | marketplace details autoupdate | false                                         |
      | marketplace name               | fixtures                                      |
      | marketplace scope              | user                                          |
      | needs reload                   | false                                         |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}]     |
      | plugin components resolved     | true                                          |
      | plugin components skills       | demo-skill                                    |
      | plugin id                      | demo@fixtures                                 |
      | plugin name                    | demo                                          |
      | plugin reasons                 |                                               |
      | plugin requires                | [{"companion":"pi-subagents","missing":false}] |
      | plugin scope                   | user                                          |
      | plugin status                  | installed                                     |
      | plugin version                 | 1.0.0                                         |
      | severity                       | info                                          |
    Then the installation record bytes of the user scope are unchanged
    When the user prompts "create the file"
    Then the model call 4 receives these messages:
      | role        | text                                                             |
      | user        | say hello                                                        |
      | assistant   | tool call bash {"command":"echo hello"}                          |
      | tool result | bash returned: hello\n                                           |
      | assistant   | Done.                                                            |
      | user        | create the file                                                  |
      | assistant   | tool call bash {"command":"touch blocked"}                       |
      | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: No files. |
    Then the project has no file "blocked" after a tool hook
    Then the installed agent checks have these outcomes:
      | check | model       | outcome         | child calls |
      |       |             | no pi-subagents | 0           |
      | check | faux/faux-1 | completed       | 1           |
    Then the prompt hook models receive no calls

  Scenario: Local list and info agree on the missing companion
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type  | prompt           |
      | check | PreToolUse | Bash    | agent | Check $ARGUMENTS |
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-subagents | project | 1.0.0   |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-subagents | user    | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-info-cascade |
      | severity     | info                |
      | needs reload | false               |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | plugin id     | plugin name | plugin status | plugin reasons | plugin scope | plugin version | plugin components resolved | plugin components skills | plugin components hooks                   | plugin requires                               |
      | fixtures         | project           | false                          | demo@fixtures | demo        | installed     |                | project      | 1.0.0          | true                       | demo-skill               | [{"event":"PreToolUse","matcher":"Bash"}] | [{"companion":"pi-subagents","missing":true}] |
      | fixtures         | user              | false                          | demo@fixtures | demo        | installed     |                | user         | 1.0.0          | true                       | demo-skill               | [{"event":"PreToolUse","matcher":"Bash"}] | [{"companion":"pi-subagents","missing":true}] |
