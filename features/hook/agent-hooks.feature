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
