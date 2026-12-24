Feature: Hook agent isolation

  An installed check can inspect evidence under the current skill's limits.
  Local scripted models exercise the companion's real foreground tools.

  Rule: A foreground check inherits the limits of the open skill

    Background:
      Given pi runs with the scripted model and these companions:
        | companion    |
        | pi-subagents |
      Given the marketplace "fixtures" is published as a dir source
      Given the marketplace "fixtures" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
        | name  | event      | matcher | type    | prompt                   | model       | timeout |
        | check | PreToolUse | Bash    | agent   | [[isolation]] $ARGUMENTS | faux/faux-1 | 30      |
        | spy   | PreToolUse | Read    | command |                          |             |         |
      Given the marketplace "fixtures" is added to the project scope
      Given the scripted model plays these steps:
        | reply | tool | arguments             |
        |       | bash | {"command":"echo ok"} |
        | Done. |      |                       |
      Given the project holds the file "proof.txt" with the text "evidence" for a tool hook
      Given the isolated check has separate evidence beside the project

    Scenario: A hook child has four inspection tools and a result tool
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments             |
        |       | read              | {"path":"proof.txt"}  |
        |       | structured_output | {"value":{"ok":true}} |
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given the user has reloaded pi
      When the user prompts "parent only"
      Then the isolated check offers "find,grep,ls,read,structured_output" with these inspection results:
        | call | result                 |
        | 1    |                        |
        | 2    | read returned evidence |
      Then the hooks record no runs
      Then the hooks show the user no messages
      Then the model receives these calls:
        | call | role        | text                                 |
        | 1    | user        | parent only                          |
        | 2    | user        | parent only                          |
        | 2    | assistant   | tool call bash {"command":"echo ok"} |
        | 2    | tool result | bash returned: ok\n                  |

    Scenario: A hook can inspect a readable sibling of its working directory
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments               |
        |       | read              | {"path":"../proof.txt"} |
        |       | structured_output | {"value":{"ok":true}}   |
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given the user has reloaded pi
      When the user prompts "parent only"
      Then the isolated check offers "find,grep,ls,read,structured_output" with these inspection results:
        | call | result                |
        | 1    |                       |
        | 2    | read returned sibling |
      Then the hooks record no runs
      Then the hooks show the user no messages
      Then the model receives these calls:
        | call | role        | text                                 |
        | 1    | user        | parent only                          |
        | 2    | user        | parent only                          |
        | 2    | assistant   | tool call bash {"command":"echo ok"} |
        | 2    | tool result | bash returned: ok\n                  |

    Scenario: A restricted skill prevents the check from reading a protected file
      Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
        """
        ---
        name: guard
        description: Restricts inspection.
        disallowed-tools: Read
        ---

        Parent only.
        """
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments             |
        |       | read              | {"path":"proof.txt"}  |
        |       | structured_output | {"value":{"ok":true}} |
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given the user has reloaded pi
      When the user prompts "/skill:demo-guard"
      Then the isolated check offers "find,grep,ls,structured_output" with these inspection results:
        | call | result           |
        | 1    |                  |
        | 2    | read unavailable |
      Then the hooks record no runs
      Then the hooks show the user no messages
      Then the model receives these calls:
        | call | role        | text                                                                                                                                                                                                                                         |
        | 1    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nParent only.\n</skill> |
        | 2    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nParent only.\n</skill> |
        | 2    | assistant   | tool call bash {"command":"echo ok"}                                                                                                                                                                                                         |
        | 2    | tool result | bash returned: ok\n                                                                                                                                                                                                                          |

    Scenario: A path restriction excludes every file inspection tool
      Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
        """
        ---
        name: guard
        description: Restricts inspection.
        disallowed-tools: Read(./proof.txt)
        ---

        Parent only.
        """
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments             |
        |       | read              | {"path":"proof.txt"}  |
        |       | structured_output | {"value":{"ok":true}} |
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given the user has reloaded pi
      When the user prompts "/skill:demo-guard"
      Then the isolated check offers "structured_output" with these inspection results:
        | call | result           |
        | 1    |                  |
        | 2    | read unavailable |
      Then the hooks record no runs
      Then the hooks show the user no messages
      Then the model receives these calls:
        | call | role        | text                                                                                                                                                                                                                                         |
        | 1    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nParent only.\n</skill> |
        | 2    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nParent only.\n</skill> |
        | 2    | assistant   | tool call bash {"command":"echo ok"}                                                                                                                                                                                                         |
        | 2    | tool result | bash returned: ok\n                                                                                                                                                                                                                          |

    Scenario: A hook child cannot run a command or delegate
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments                          |
        |       | bash              | {"command":"touch forbidden"}      |
        |       | subagent          | {"agent":"scout","task":"inspect"} |
        |       | structured_output | {"value":{"ok":true}}              |
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given the user has reloaded pi
      When the user prompts "parent only"
      Then the isolated check offers "find,grep,ls,read,structured_output" with these inspection results:
        | call | result           |
        | 1    |                  |
        | 2    | bash unavailable |
        | 3    | bash unavailable |
      Then the hooks record no runs
      Then the hooks show the user no messages
      Then the model receives these calls:
        | call | role        | text                                 |
        | 1    | user        | parent only                          |
        | 2    | user        | parent only                          |
        | 2    | assistant   | tool call bash {"command":"echo ok"} |
        | 2    | tool result | bash returned: ok\n                  |
      Then the project has no file "forbidden" after a tool hook

  Rule: Only the main session evaluates checks

    Background:
      Given the marketplace "fixtures" is published as a dir source
      Given the marketplace "fixtures" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
        | name  | event        | matcher | type    | prompt                   | model       | timeout |
        | check | PreToolUse   | *       | agent   | [[isolation]] $ARGUMENTS | faux/faux-1 | 60      |
        | spy   | PreToolUse   | *       | command |                          |             |         |
        | stop  | SubagentStop | *       | command |                          |             |         |
      Given the marketplace "fixtures" is added to the project scope

    Scenario: The inspection does not start a second check
      Given pi runs with the scripted model and these companions:
        | companion    |
        | pi-subagents |
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments             |
        |       | read              | {"path":"proof.txt"}  |
        |       | structured_output | {"value":{"ok":true}} |
      Given the project holds the file "proof.txt" with the text "evidence" for a tool hook
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments             |
        |       | bash | {"command":"echo ok"} |
        | Done. |      |                       |
      When the user prompts "parent only"
      Then the isolated check offers "find,grep,ls,read,structured_output" with these inspection results:
        | call | result                 |
        | 1    |                        |
        | 2    | read returned evidence |
      Then the hooks record these runs:
        | event      | session | tool name | tool use id  | tool input            | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
        | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo ok"} | {project dir} |                 | spy       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      Then the model receives these calls:
        | call | role        | text                                 |
        | 1    | user        | parent only                          |
        | 2    | user        | parent only                          |
        | 2    | assistant   | tool call bash {"command":"echo ok"} |
        | 2    | tool result | bash returned: ok\n                  |

    Scenario: A background child skips an installed agent check
      Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
      Given the isolated background child logs hook decisions
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments              |
        |       | structured_output | {"value":{"ok":false}} |
      Given the scripted model plays these steps:
        | reply | tool | arguments             |
        |       | bash | {"command":"echo ok"} |
        | Done. |      |                       |
      When the user prompts "parent only"
      Then the isolated background child reports one skipped check
      Then the agent hooks have no child activity
      Then the hooks record these runs:
        | event      | session | tool name | tool use id  | tool input            | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
        | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo ok"} | {project dir} |                 | spy       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      Then the model receives these calls:
        | call | role        | text                                 |
        | 1    | user        | parent only                          |
        | 2    | user        | parent only                          |
        | 2    | assistant   | tool call bash {"command":"echo ok"} |
        | 2    | tool result | bash returned: ok\n                  |

    Scenario: A foreign subagent tool cannot answer an agent check
      Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
      Given pi runs with the scripted model and a foreign subagent tool
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments              |
        |       | structured_output | {"value":{"ok":false}} |
      Given the scripted model plays these steps:
        | reply | tool | arguments             |
        |       | bash | {"command":"echo ok"} |
        | Done. |      |                       |
      When the user prompts "parent only"
      Then the isolated foreign tool receives no delegation
      Then the hooks record these runs:
        | event      | session | tool name | tool use id  | tool input            | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
        | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo ok"} | {project dir} |                 | spy       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      Then the model receives these calls:
        | call | role        | text                                 |
        | 1    | user        | parent only                          |
        | 2    | user        | parent only                          |
        | 2    | assistant   | tool call bash {"command":"echo ok"} |
        | 2    | tool result | bash returned: ok\n                  |

  Rule: A check under a limit on every tool still gives its verdict

    Background:
      Given pi runs with the scripted model and these companions:
        | companion    |
        | pi-subagents |
      Given the marketplace "fixtures" is published as a dir source
      Given the marketplace "fixtures" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
        | name  | event      | matcher | type  | prompt                   | model       | timeout |
        | check | PreToolUse | Bash    | agent | [[isolation]] $ARGUMENTS | faux/faux-1 | 30      |
      Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
        """
        ---
        name: guard
        description: Restricts inspection.
        disallowed-tools: "*"
        ---

        Parent only.
        """
      Given the marketplace "fixtures" is added to the project scope
      Given the project holds the file "proof.txt" with the text "evidence" for a tool hook
      Given the isolated check has separate evidence beside the project
      Given the user has run "/claude:plugin install demo@fixtures --scope project"
      Given the user has reloaded pi

    Scenario: A limit on every tool leaves the check only its result tool
      Given the scripted model plays these steps:
        | reply | tool | arguments             |
        |       | bash | {"command":"echo ok"} |
        | Done. |      |                       |
      Given the agent hook "isolation" on "faux/faux-1" plays these steps:
        | reply | tool              | arguments             |
        |       | read              | {"path":"proof.txt"}  |
        |       | structured_output | {"value":{"ok":true}} |
      When the user prompts "/skill:demo-guard"
      Then the isolated check offers "structured_output" with these inspection results:
        | call | result           |
        | 1    |                  |
        | 2    | read unavailable |
      Then the hooks show the user no messages
      Then the model receives these calls:
        | call | role        | text                                                                                                                                                                                                                                         |
        | 1    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nParent only.\n</skill> |
        | 2    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nParent only.\n</skill> |
        | 2    | assistant   | tool call bash {"command":"echo ok"}                                                                                                                                                                                                         |
        | 2    | tool result | bash failed: Permission to use Bash has been denied.                                                                                                                                                                                         |
