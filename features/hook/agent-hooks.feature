Feature: Hook agent hooks

  A plugin can ask an agent to check a session event.
  The installed pi-subagents companion uses a local scripted model.

  Scenario: A SessionStart agent hook reports a mismatch without starting a child
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the agent hook "check" on "faux/faux-1" plays these steps:
      | reply | tool              | arguments              |
      |       | structured_output | {"value":{"ok":false}} |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher | type  | prompt                | model       | timeout |
      | check | SessionStart | *       | agent | [[check]] $ARGUMENTS | faux/faux-1 | 30      |
    Given the marketplace "fixtures" is added to the project scope
    Given the scripted model plays these steps:
      | reply          |
      | Session ready. |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons            | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook type mismatch | project | 1.0.0   |
    Then the agent hooks have no child activity
    When the user reloads pi
    Then the session reports no results
    Then the agent hooks have no child activity
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |
    Then pi returns these model replies:
      | reply          |
      | Session ready. |
    Then the agent hooks have no child activity

  Scenario: An installed agent check blocks Bash and the next request gets its reason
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
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type  | prompt               | model       | timeout |
      | check | PreToolUse | Bash    | agent | [[check]] $ARGUMENTS | faux/faux-1 | 30      |
    Given the marketplace "fixtures" is added to the project scope
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the agent hooks have no child activity
    When the user reloads pi
    Then the session reports no results
    Then the agent hooks have no child activity
    When the user prompts "create the file"
    Then the agent hook sends these messages to one structured child:
      | key   | model       | index | overflow | wrapped | tools                                           | role | text                                                                                                                                                                                                            |
      | check | faux/faux-1 | 0     | false    | true    | ["find","grep","ls","read","structured_output"] | user | task [[check]] {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch blocked"},"tool_use_id":"{tool use 1}"} |
    Then the model receives these calls:
      | call | role        | text                                                             |
      | 1    | user        | create the file                                                  |
      | 2    | user        | create the file                                                  |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                       |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [agent hook]: No files. |
    Then the project has no file "blocked" after a tool hook
    Then the prompt hook models receive no calls
