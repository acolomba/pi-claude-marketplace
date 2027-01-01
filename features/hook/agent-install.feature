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
    Then the project has no file "blocked"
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
      | marketplace name | marketplace scope | marketplace details autoupdate | plugin id     | plugin name | plugin status | plugin reasons | plugin scope | plugin version | plugin components resolved | plugin components skills | plugin components hooks                   | plugin requires                               | plugin notes                                                                                                                                                       |
      | fixtures         | project           | false                          | demo@fixtures | demo        | installed     |                | project      | 1.0.0          | true                       | demo-skill               | [{"event":"PreToolUse","matcher":"Bash"}] | [{"companion":"pi-subagents","missing":true}] | the hooks do not run: "demo" is also the name of demo@fixtures [user], and one plugin per name runs its hooks. Disable or uninstall the copy that you do not need. |
      | fixtures         | user              | false                          | demo@fixtures | demo        | installed     |                | user         | 1.0.0          | true                       | demo-skill               | [{"event":"PreToolUse","matcher":"Bash"}] | [{"companion":"pi-subagents","missing":true}] |                                                                                                                                                                    |

  Scenario Outline: Only runnable declarations require the companion
    Given pi runs with the scripted model
    Given the agent hook "plugin" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the agent hook "skill" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the agent hook "spare" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "skills": ["./extra"] }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "<plugin event>": [{ "hooks": [{
        "type": "<plugin type>", "command": "true", "prompt": "[[plugin]] $ARGUMENTS", "model": "faux/faux-1"
      }] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"<skill event>": [{"hooks": [{"type": "<skill type>", "command": "true", "prompt": "[[skill]] $ARGUMENTS", "model": "faux/faux-1"}]}]}
      ---

      Follow the rule.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "extra/<spare folder>/SKILL.md" with this text:
      """
      ---
      description: <spare description>
      hooks: {"PreToolUse": [{"hooks": [{"type": "<spare type>", "command": "true", "prompt": "[[spare]] $ARGUMENTS", "model": "faux/faux-1"}]}]}
      ---

      Stay unused.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo hello"} |
      | Done. |      |                          |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the plugin info names the companion "<requires>"
    When the user runs "/claude:plugin install demo@fixtures --scope <target>"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status   | reasons   | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | <status> | <reasons> | project | 1.0.0   |
    When the user runs "/claude:plugin list --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status   | reasons        | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | <status> | <list reasons> | project | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the plugin info names the companion "<requires>"
    When the user adds pi-subagents to pi's settings
    When the user reloads pi
    Then the session reports no results
    When the user prompts "/skill:demo-guard"
    Then the hooks show the user no messages
    Then the installed agent checks that asked a child are "<asked>"

    Examples:
      | declaration                         | plugin event | plugin type | skill event  | skill type | spare folder | spare type | spare description | target            | requires              | status              | reasons               | list reasons          | asked         |
      | a skill's check                     | PreToolUse   | command     | PreToolUse   | agent      | spare        | command    | Stays unused.     | project           | pi-subagents, missing | installed           | requires pi-subagents | requires pi-subagents | skill         |
      | a plugin's check                    | PreToolUse   | agent       | PreToolUse   | command    | spare        | command    | Stays unused.     | project           | pi-subagents, missing | installed           | requires pi-subagents | requires pi-subagents | plugin        |
      | a check of each                     | PreToolUse   | agent       | PreToolUse   | agent      | spare        | command    | Stays unused.     | project           | pi-subagents, missing | installed           | requires pi-subagents | requires pi-subagents | plugin, skill |
      | a skill's check on SubagentStop     | PreToolUse   | command     | SubagentStop | agent      | spare        | command    | Stays unused.     | project           |                       | installed           |                       |                       |               |
      | a plugin's check on SessionStart    | SessionStart | agent       | PreToolUse   | command    | spare        | command    | Stays unused.     | project           |                       | installed           | hook type mismatch    |                       |               |
      | a check of a skill with a used name | PreToolUse   | command     | PreToolUse   | command    | guard        | agent      | Stays unused.     | project           |                       | installed           |                       |                       |               |
      | a check of a malformed skill        | PreToolUse   | command     | PreToolUse   | command    | spare        | agent      | 'Stays' unused.   | project           |                       | installed           | malformed skill       |                       |               |
      | a plugin's check on SubagentStop    | SubagentStop | agent       | PreToolUse   | command    | spare        | command    | Stays unused.     | project --partial |                       | partially-installed | unsupported hooks     | unsupported hooks     |               |
      | a plugin's hook of an unknown type  | PreToolUse   | future_type | PreToolUse   | command    | spare        | command    | Stays unused.     | project --partial |                       | partially-installed | unsupported hooks     | unsupported hooks     |               |

  Scenario: A check in a skipped skill leaves only the warning about its skill
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "commands/taken.md" with this text:
      """
      ---
      description: Runs a task.
      ---

      Run the task.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "taken" with this skill file:
      """
      ---
      description: Stays unused.
      hooks: {"PreToolUse": [{"hooks": [{"type": "agent", "prompt": "Check $ARGUMENTS"}]}]}
      ---

      Stay unused.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "broken" with this skill file:
      """
      ---
      description: 'Stays' unused.
      hooks: {"PreToolUse": [{"hooks": [{"type": "agent", "prompt": "Check $ARGUMENTS"}]}]}
      ---

      Stay unused.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | summary                             | header                                                              | lines                                                                                               |
      | cascade    | warning  | true         | A plugin operation needs attention. |                                                                     |                                                                                                     |
      | diagnostic | warning  | false        |                                     | Plugin "demo" [project] installed; 1 declared component has a note. | skill source "taken" has the same name "demo:taken" as a command of the plugin; ignoring the skill. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | malformed skill | project | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the plugin info names the companion ""

  Scenario: A skill's check runs once on success
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the agent hook "deny" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                   |
      |       | structured_output | {"value":{"ok":false,"reason":"No files."}} |
    Given the agent hook "fail" on "faux/faux-1" plays these steps:
      | reply | error           |
      |       | request refused |
    Given the agent hook "allow" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "agent", "prompt": "Check $ARGUMENTS", "model": "faux/faux-1", "once": true}]}]}
      ---

      Follow the rule.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                    |
      |       | bash | {"command":"touch blocked # [[deny]]"}       |
      |       | bash | {"command":"printf a >> marker # [[fail]]"}  |
      |       | bash | {"command":"printf b >> marker # [[allow]]"} |
      |       | bash | {"command":"printf c >> marker # [[deny]]"}  |
      | Done. |      |                                              |
      |       | bash | {"command":"touch blocked # [[deny]]"}       |
      | Done. |      |                                              |
    When the user prompts "/skill:demo-guard"
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | deny  | faux/faux-1 | completed | 1           |
      | fail  | faux/faux-1 | failed    | 1           |
      | allow | faux/faux-1 | completed | 1           |
    Then the project file "marker" has the text "abc" after a tool hook
    Then the project has no file "blocked"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                |
      | error    | PreToolUse:Bash hook error: demo@fixtures agent hook: The agent request failed. The hook did not check this action. |
    Then the model call 5 receives these messages:
      | role        | text                                                                                                                                                                                                                                             |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nFollow the rule.\n</skill> |
      | assistant   | tool call bash {"command":"touch blocked # [[deny]]"}                                                                                                                                                                                            |
      | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: No files.                                                                                                                                                                                 |
      | assistant   | tool call bash {"command":"printf a >> marker # [[fail]]"}                                                                                                                                                                                       |
      | tool result | bash returned: (no output)                                                                                                                                                                                                                       |
      | assistant   | tool call bash {"command":"printf b >> marker # [[allow]]"}                                                                                                                                                                                      |
      | tool result | bash returned: (no output)                                                                                                                                                                                                                       |
      | assistant   | tool call bash {"command":"printf c >> marker # [[deny]]"}                                                                                                                                                                                       |
      | tool result | bash returned: (no output)                                                                                                                                                                                                                       |
    When the user prompts "/skill:demo-guard"
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | deny  | faux/faux-1 | completed | 1           |
      | fail  | faux/faux-1 | failed    | 1           |
      | allow | faux/faux-1 | completed | 1           |
      | deny  | faux/faux-1 | completed | 1           |
    Then the project has no file "blocked"
    Then the hooks show the user no messages

  Scenario: A check that a skill runs once still refuses the second replacement of an edit
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the project holds the file "document.txt" with the text "first second" for a tool hook
    Given the agent hook "allow" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the agent hook "deny" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                        |
      |       | read              | {"path":"document.txt"}                          |
      |       | read              | {"path":"document.txt"}                          |
      |       | read              | {"path":"document.txt"}                          |
      |       | read              | {"path":"document.txt"}                          |
      |       | structured_output | {"value":{"ok":false,"reason":"Keep the word."}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"PreToolUse": [{"matcher": "Edit", "hooks": [{"type": "agent", "prompt": "Check $ARGUMENTS", "model": "faux/faux-1", "once": true}]}]}
      ---

      Follow the rule.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                                      |
      |       | edit | {"path":"document.txt","edits":[{"oldText":"first","newText":"one [[allow]]"},{"oldText":"second","newText":"two [[deny]]"}]} |
      | Done. |      |                                                                                                                                |
    When the user prompts "/skill:demo-guard"
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | allow | faux/faux-1 | completed | 1           |
      | deny  | faux/faux-1 | completed | 5           |
    Then the project file "document.txt" has the text "first second" after a tool hook
    Then the hooks show the user no messages

  Scenario: A check that the plugin and its skill both declare asks one child
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "agent", "prompt": "[[check]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"PreToolUse": [{"matcher": "Bash", "hooks": [{ "type": "agent", "prompt": "[[check]] $ARGUMENTS", "model": "faux/faux-1", "once": true }]}]}
      ---

      Follow the rule.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments              |
      |       | bash | {"command":"echo one"} |
      |       | bash | {"command":"echo two"} |
      | Done. |      |                        |
    When the user prompts "/skill:demo-guard"
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | check | faux/faux-1 | completed | 1           |
      | check | faux/faux-1 | completed | 1           |
    Then the hooks show the user no messages

  Scenario Outline: Replacing one source preserves the other check
    Given pi runs with the scripted model
    Given the agent hook "plugin" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the agent hook "skill" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "agent", "prompt": "[[plugin]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"PreToolUse": [{"matcher": "Bash", "hooks": [{ "type": "agent", "prompt": "[[skill]] $ARGUMENTS", "model": "faux/faux-1" }]}]}
      ---

      Follow the rule.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "<plugin type>", "command": "true", "prompt": "[[plugin]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"PreToolUse": [{"matcher": "Bash", "hooks": [{ "type": "<skill type>", "command": "true", "prompt": "[[skill]] $ARGUMENTS", "model": "faux/faux-1" }]}]}
      ---

      Follow the new rule.
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo hello"} |
      | Done. |      |                          |
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons               | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated | requires pi-subagents | project | 1.0.0 | 1.1.0 |
    When the user adds pi-subagents to pi's settings
    When the user reloads pi
    Then the session reports no results
    When the user runs "/claude:plugin info demo@fixtures"
    Then the plugin info names the companion "pi-subagents"
    When the user prompts "/skill:demo-guard"
    Then the installed agent checks that asked a child are "<asked>"
    Then the hooks show the user no messages

    Examples:
      | kept               | plugin type | skill type | asked         |
      | the plugin's check | agent       | command    | plugin        |
      | the skill's check  | command     | agent      | skill         |
      | both checks        | agent       | agent      | plugin, skill |

  Scenario Outline: Removing the last check removes the requirement
    Given pi runs with the scripted model
    Given the agent hook "plugin" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the agent hook "skill" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments             |
      |       | structured_output | {"value":{"ok":true}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "agent", "prompt": "[[plugin]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"PreToolUse": [{"matcher": "Bash", "hooks": [{ "type": "agent", "prompt": "[[skill]] $ARGUMENTS", "model": "faux/faux-1" }]}]}
      ---

      Follow the rule.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "<plugin type>", "command": "true", "prompt": "[[plugin]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"PreToolUse": [{"matcher": "Bash", "hooks": [{ "type": "<skill type>", "command": "true", "prompt": "[[skill]] $ARGUMENTS", "model": "faux/faux-1" }]}]}
      ---

      Follow the rule.
      """
    Given the user has run "/claude:plugin update demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.2.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "command", "command": "true" }
      ] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Follows a rule.
      hooks: {"PreToolUse": [{"matcher": "Bash", "hooks": [{ "type": "command", "command": "true" }]}]}
      ---

      Follow the rule.
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo hello"} |
      | Done. |      |                          |
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.1.0 | 1.2.0 |
    When the user runs "/claude:plugin list --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.2.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the plugin info names the companion ""
    When the user adds pi-subagents to pi's settings
    When the user reloads pi
    Then the session reports no results
    When the user prompts "/skill:demo-guard"
    Then the installed agent checks that asked a child are ""
    Then the hooks show the user no messages

    Examples:
      | last check   | plugin type | skill type |
      | the plugin's | agent       | command    |
      | the skill's  | command     | agent      |
      | both at once | agent       | agent      |

  Scenario: A fork keeps the requirement after the last check is removed
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "agent", "prompt": "[[plugin]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "apart" with this skill file:
      """
      ---
      name: apart
      description: Works apart.
      context: fork
      ---

      Work apart.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "command", "command": "true" }
      ] }] } }
      """
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons               | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated | requires pi-subagents | project | 1.0.0 | 1.1.0 |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the plugin info names the companion "pi-subagents, missing"

  Scenario: Disable stops the check and enable restores it
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                   |
      |       | structured_output | {"value":{"ok":false,"reason":"No files."}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "agent", "prompt": "[[check]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
      |       | bash | {"command":"touch allowed"} |
      | Done. |      |                             |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | check | faux/faux-1 | completed | 1           |
    Then the project has no file "blocked"
    Then the model call 2 receives these messages:
      | role        | text                                                             |
      | user        | create the file                                                  |
      | assistant   | tool call bash {"command":"touch blocked"}                       |
      | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: No files. |
    When the user runs "/claude:plugin disable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status   | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | disabled |         | project | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "create another file"
    Then the model call 4 receives these messages:
      | role        | text                                                             |
      | user        | create the file                                                  |
      | assistant   | tool call bash {"command":"touch blocked"}                       |
      | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: No files. |
      | assistant   | Done.                                                            |
      | user        | create another file                                              |
      | assistant   | tool call bash {"command":"touch allowed"}                       |
      | tool result | bash returned: (no output)                                       |
    Then the project file "allowed" has the text "" after a tool hook
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | check | faux/faux-1 | completed | 1           |
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "create the file"
    Then the model call 6 receives these messages:
      | role        | text                                                             |
      | user        | create the file                                                  |
      | assistant   | tool call bash {"command":"touch blocked"}                       |
      | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: No files. |
      | assistant   | Done.                                                            |
      | user        | create another file                                              |
      | assistant   | tool call bash {"command":"touch allowed"}                       |
      | tool result | bash returned: (no output)                                       |
      | assistant   | Done.                                                            |
      | user        | create the file                                                  |
      | assistant   | tool call bash {"command":"touch blocked"}                       |
      | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: No files. |
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | check | faux/faux-1 | completed | 1           |
      | check | faux/faux-1 | completed | 1           |
    Then the project has no file "blocked"
    Then the hooks show the user no messages

  Scenario: Apply reports the requirement on the dependency it installs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | lib  | 1.0.0   | bar          |
      | bar  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   | bar          |
      | bar  | 1.0.0   |              |
    Given the published plugin "bar" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "agent", "prompt": "Check $ARGUMENTS" }
      ] }] } }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons                                     | scope   | version |
      | tools            | project           | bar@tools | bar  | installed | dependency installed, requires pi-subagents | project | 1.0.0   |
      | tools            | project           | lib@tools | lib  | installed | dependency installed                        | project | 1.0.0   |

  Scenario: Enable reports the requirement on the dependency it enables
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | bar          |
      | bar  | 1.0.0   |              |
    Given the published plugin "bar" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "agent", "prompt": "Check $ARGUMENTS" }
      ] }] } }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project", which warned
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable bar@tools --scope project"
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons                                   | scope   | version |
      | tools            | project           | app@tools | app       | installed |                                           | project | 1.0.0   |
      | tools            | project           | bar@tools | bar@tools | installed | dependency enabled, requires pi-subagents | project | 1.0.0   |

  Scenario: Reinstall restores an omitted agent check
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                   |
      |       | structured_output | {"value":{"ok":false,"reason":"No files."}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "command", "command": "printf r >> guarded" }
      ] }], "PermissionRequest": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --partial"
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "command", "command": "printf r >> guarded" },
        { "type": "agent", "prompt": "[[check]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the files of the project scope are remembered
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"echo hello"}    |
      | Done. |      |                             |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user runs "/claude:plugin list"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons           | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported hooks | project | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the plugin info names the companion ""
    Then the project installation of "demo@fixtures" holds no agent check
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say hello"
    Then the model call 2 receives these messages:
      | role        | text                                    |
      | user        | say hello                               |
      | assistant   | tool call bash {"command":"echo hello"} |
      | tool result | bash returned: hello\n                  |
    Then the agent hooks have no child activity
    Then the project file "guarded" has the text "r" after a tool hook
    Then the files of the project scope are unchanged
    When the user runs "/claude:plugin reinstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | reinstalled |         | project | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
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
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | check | faux/faux-1 | completed | 1           |
    Then the project has no file "blocked"
    Then the project file "guarded" has the text "rr" after a tool hook
    Then the hooks show the user no messages

  Scenario: Update admits an agent check beside an existing command
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments                                   |
      |       | structured_output | {"value":{"ok":false,"reason":"No files."}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "command", "command": "printf r >> guarded" }
      ] }], "PermissionRequest": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --partial"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "command", "command": "printf r >> guarded" },
        { "type": "agent", "prompt": "[[check]] $ARGUMENTS", "model": "faux/faux-1" }
      ] }] } }
      """
    Given the files of the project scope are remembered
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"echo hello"}    |
      | Done. |      |                             |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user runs "/claude:plugin list"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons           | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported hooks | project | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the plugin info names the companion ""
    Then the project installation of "demo@fixtures" holds no agent check
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.1.0 |
    When the user prompts "say hello"
    Then the model call 2 receives these messages:
      | role        | text                                    |
      | user        | say hello                               |
      | assistant   | tool call bash {"command":"echo hello"} |
      | tool result | bash returned: hello\n                  |
    Then the agent hooks have no child activity
    Then the project file "guarded" has the text "r" after a tool hook
    Then the files of the project scope are unchanged
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 1.1.0 |
    When the user reloads pi
    Then the session reports no results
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
    Then the installed agent checks have these outcomes:
      | check | model       | outcome   | child calls |
      | check | faux/faux-1 | completed | 1           |
    Then the project has no file "blocked"
    Then the project file "guarded" has the text "rr" after a tool hook
    Then the hooks show the user no messages
