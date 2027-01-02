Feature: Skill run tool limits

  A skill's disallowed-tools limits apply during its run and in linked children.
  Limited tools stay listed, including those on the user's MCP servers (OWNSERVERLIMIT-01).
  A local marketplace, a scripted model, stub servers and a Pi child stand in for a
  published marketplace, a real model, the user's servers and a background child.

  Scenario: A skill that limits Write has its write call refused while write stays offered
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Write
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                |
      |       | write | {"path":"notes.txt","content":"changed"} |
      | Kept. |       |                                          |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                    |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                                                                                                                      |
    Then the model call 2 is offered the tool "write"

  Scenario: A list item of disallowed-tools whose parenthesis is not closed leaves the next item a limit of its own
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools:
        - Bash(git push
        - Write
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                |
      |       | write | {"path":"notes.txt","content":"changed"} |
      | Kept. |       |                                          |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                    |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                                                                                                                      |

  Scenario: The limits of a skill end with its run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Write
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool  | arguments                                |
      | Kept.    |       |                                          |
      |          | write | {"path":"notes.txt","content":"changed"} |
      | Written. |       |                                          |
    Given the user has prompted "/skill:demo-guard"
    When the user prompts "Write the notes."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | Kept.                                                                                                                                                                                                                                                       |
      | user        | Write the notes.                                                                                                                                                                                                                                            |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                    |
      | tool result | write returned: Successfully wrote to notes.txt                                                                                                                                                                                                             |

  Scenario: A PreToolUse rewrite into a limited command is refused with the command it left
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Bash(rm *), Write
      ---

      Keep the notes as they are.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event       | matcher | form   | if                    | output                                                                                          |
      | rewrite-remove | PreToolUse  | Bash    | script | Bash(echo rewrite-me) | {"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"command":"rm -f nofile"}}} |
      | rewrite-echo   | PreToolUse  | Bash    | script | Bash(rm -f nofile2)   | {"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"command":"echo safe2"}}}   |
      | after          | PostToolUse | Bash    | shell  |                       |                                                                                                 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                     |
      |       | bash | {"command":"echo rewrite-me"} |
      |       | bash | {"command":"rm -f nofile2"}   |
      | Kept. |      |                               |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call bash {"command":"echo rewrite-me"}                                                                                                                                                                                                                |
      | tool result | bash failed: Permission to use Bash with command rm -f nofile has been denied.                                                                                                                                                                              |
      | assistant   | tool call bash {"command":"rm -f nofile2"}                                                                                                                                                                                                                  |
      | tool result | bash returned: safe2\n                                                                                                                                                                                                                                      |
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | duration ms    | tool input                    | tool response                                                                 | cwd           | transcript path | arguments      | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Bash      | {tool use 1} |                | {"command":"echo rewrite-me"} |                                                                               | {project dir} |                 | rewrite-remove | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | Bash      | {tool use 2} |                | {"command":"rm -f nofile2"}   |                                                                               | {project dir} |                 | rewrite-echo   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Bash      | {tool use 2} | {milliseconds} | {"command":"echo safe2"}      | {"interrupted":false,"structuredContent":[{"type":"text","text":"safe2\\n"}],"stdout":"safe2\\n","stderr":""} | {project dir} |                 | after          | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A command rule refuses its command behind an assignment, a subshell, or env, by a path to it, and in a shell script
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Bash(rm *)
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                            |
      |       | bash | {"command":"FOO=1 rm -f nofile"}     |
      |       | bash | {"command":"(rm -f nofile)"}         |
      |       | bash | {"command":"env rm -f nofile"}       |
      |       | bash | {"command":"/bin/rm -f nofile"}      |
      |       | bash | {"command":"bash -c 'rm -f nofile'"} |
      |       | bash | {"command":"echo kept"}              |
      | Kept. |      |                                      |
    When the user prompts "/skill:demo-guard"
    Then the model call 7 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call bash {"command":"FOO=1 rm -f nofile"}                                                                                                                                                                                                             |
      | tool result | bash failed: Permission to use Bash with command FOO=1 rm -f nofile has been denied.                                                                                                                                                                        |
      | assistant   | tool call bash {"command":"(rm -f nofile)"}                                                                                                                                                                                                                 |
      | tool result | bash failed: Permission to use Bash with command (rm -f nofile) has been denied.                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"env rm -f nofile"}                                                                                                                                                                                                               |
      | tool result | bash failed: Permission to use Bash with command env rm -f nofile has been denied.                                                                                                                                                                          |
      | assistant   | tool call bash {"command":"/bin/rm -f nofile"}                                                                                                                                                                                                              |
      | tool result | bash failed: Permission to use Bash with command /bin/rm -f nofile has been denied.                                                                                                                                                                         |
      | assistant   | tool call bash {"command":"bash -c 'rm -f nofile'"}                                                                                                                                                                                                         |
      | tool result | bash failed: A permission rule denies a command inside this shell -c script, so Claude Code could not check it for dangerous removals. Approving runs the whole script, including that command.                                                             |
      | assistant   | tool call bash {"command":"echo kept"}                                                                                                                                                                                                                      |
      | tool result | bash returned: kept\n                                                                                                                                                                                                                                       |

  Scenario: A command rule refuses its command after a comment line or a heredoc that holds an apostrophe
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Bash(rm *)
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                  |
      |       | bash | {"command":"# clean up, don't keep it\\nrm -f nofile"}     |
      |       | bash | {"command":"cat <<'EOF'\\nit's kept\\nEOF\\nrm -f nofile"} |
      |       | bash | {"command":"echo kept"}                                    |
      | Kept. |      |                                                            |
    When the user prompts "/skill:demo-guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call bash {"command":"# clean up, don't keep it\\nrm -f nofile"}                                                                                                                                                                                       |
      | tool result | bash failed: Permission to use Bash with command # clean up, don't keep it\nrm -f nofile has been denied.                                                                                                                                                   |
      | assistant   | tool call bash {"command":"cat <<'EOF'\\nit's kept\\nEOF\\nrm -f nofile"}                                                                                                                                                                                   |
      | tool result | bash failed: Permission to use Bash with command cat <<'EOF'\nit's kept\nEOF\nrm -f nofile has been denied.                                                                                                                                                 |
      | assistant   | tool call bash {"command":"echo kept"}                                                                                                                                                                                                                      |
      | tool result | bash returned: kept\n                                                                                                                                                                                                                                       |

  Scenario: A command rule refuses only the commands that it matches, whatever expansion a command holds
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the remote.
      disallowed-tools: Bash(git push *)
      ---

      Keep the remote as it is.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                             |
      |       | bash | {"command":"X=kept; echo $X"}         |
      |       | bash | {"command":"echo $(echo kept)"}       |
      |       | bash | {"command":"git push origin nowhere"} |
      | Kept. |      |                                       |
    When the user prompts "/skill:demo-guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                      |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the remote as it is.\n</skill> |
      | assistant   | tool call bash {"command":"X=kept; echo $X"}                                                                                                                                                                                                              |
      | tool result | bash returned: kept\n                                                                                                                                                                                                                                     |
      | assistant   | tool call bash {"command":"echo $(echo kept)"}                                                                                                                                                                                                            |
      | tool result | bash returned: kept\n                                                                                                                                                                                                                                     |
      | assistant   | tool call bash {"command":"git push origin nowhere"}                                                                                                                                                                                                      |
      | tool result | bash failed: Permission to use Bash with command git push origin nowhere has been denied.                                                                                                                                                                 |

  Scenario: A PreToolUse hook that allows a limited command does not pass the limit
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Bash(rm *), Write
      ---

      Keep the notes as they are.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event       | matcher | form   | if                    | output                                                                                                                       |
      | rewrite-remove | PreToolUse  | Bash    | script | Bash(echo rewrite-me) | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"command":"rm -f nofile"}}} |
      | rewrite-echo   | PreToolUse  | Bash    | script | Bash(rm -f nofile2)   | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"command":"echo safe2"}}}   |
      | after          | PostToolUse | Bash    | shell  |                       |                                                                                                                              |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                     |
      |       | bash | {"command":"echo rewrite-me"} |
      |       | bash | {"command":"rm -f nofile2"}   |
      | Kept. |      |                               |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call bash {"command":"echo rewrite-me"}                                                                                                                                                                                                                |
      | tool result | bash failed: Permission to use Bash with command rm -f nofile has been denied.                                                                                                                                                                              |
      | assistant   | tool call bash {"command":"rm -f nofile2"}                                                                                                                                                                                                                  |
      | tool result | bash returned: safe2\n                                                                                                                                                                                                                                      |
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | duration ms    | tool input                    | tool response                                                                 | cwd           | transcript path | arguments      | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Bash      | {tool use 1} |                | {"command":"echo rewrite-me"} |                                                                               | {project dir} |                 | rewrite-remove | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | Bash      | {tool use 2} |                | {"command":"rm -f nofile2"}   |                                                                               | {project dir} |                 | rewrite-echo   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Bash      | {tool use 2} | {milliseconds} | {"command":"echo safe2"}      | {"interrupted":false,"structuredContent":[{"type":"text","text":"safe2\\n"}],"stdout":"safe2\\n","stderr":""} | {project dir} |                 | after          | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An Agent type limit refuses a subagent call for that agent after its PreToolUse hooks
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" described as "Runs the given task." with this body:
      """
      Run the task you are given and report what happened.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the runner.
      disallowed-tools: Agent(demo:runner)
      ---

      Keep the runner idle.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher |
      | before | PreToolUse  | Agent   |
      | after  | PostToolUse | Agent   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                                     |
      |       | subagent | {"agent":"demo:runner","task":"Run the tests.","async":false} |
      | Idle. |          |                                                               |
    When the user prompts "/skill:demo-guard"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                  |
      | 1    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the runner idle.\n</skill> |
      | 2    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the runner idle.\n</skill> |
      | 2    | assistant   | tool call subagent {"agent":"demo:runner","task":"Run the tests.","async":false}                                                                                                                                                                      |
      | 2    | tool result | subagent failed: Agent type 'demo:runner' has been denied by permission rule 'Agent(demo:runner)' from command.                                                                                                                                       |
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                                                                          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Agent     | {tool use 1} | {"prompt":"Run the tests.","subagent_type":"demo:runner","run_in_background":false} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An Agent type limit refuses a subagent call for that agent by the alias of its file or with spaces around its type
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" described as "Runs the given task." with this body:
      """
      Run the task you are given and report what happened.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the runner.
      disallowed-tools: Agent(demo:runner)
      ---

      Keep the runner idle.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                                                           |
      |       | subagent | {"agent":"pi-claude-marketplace-demo-runner","task":"Run the tests.","async":false} |
      |       | subagent | {"agent":" demo:runner ","task":"Run the tests.","async":false}                     |
      | Idle. |          |                                                                                     |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                  |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the runner idle.\n</skill> |
      | assistant   | tool call subagent {"agent":"pi-claude-marketplace-demo-runner","task":"Run the tests.","async":false}                                                                                                                                                |
      | tool result | subagent failed: Agent type 'demo:runner' has been denied by permission rule 'Agent(demo:runner)' from command.                                                                                                                                       |
      | assistant   | tool call subagent {"agent":" demo:runner ","task":"Run the tests.","async":false}                                                                                                                                                                    |
      | tool result | subagent failed: Agent type 'demo:runner' has been denied by permission rule 'Agent(demo:runner)' from command.                                                                                                                                       |

  Scenario: An Agent limit refuses a resume of a child, and a tasks run when pi has no subagent_launch to ask before each child
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_resume", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" described as "Runs the given task." with this body:
      """
      Run the task you are given and report what happened.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the runner.
      disallowed-tools: Agent
      ---

      Keep the runner idle.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool            | arguments                                                   |
      |       | subagent_resume | {"id":"run-1","message":"Go on."}                           |
      |       | subagent        | {"tasks":[{"agent":"demo:runner","task":"Run the tests."}]} |
      | Idle. |                 |                                                             |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                  |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the runner idle.\n</skill> |
      | assistant   | tool call subagent_resume {"id":"run-1","message":"Go on."}                                                                                                                                                                                           |
      | tool result | subagent_resume failed: Permission to use Agent has been denied.                                                                                                                                                                                      |
      | assistant   | tool call subagent {"tasks":[{"agent":"demo:runner","task":"Run the tests."}]}                                                                                                                                                                        |
      | tool result | subagent failed: Permission to use Agent has been denied.                                                                                                                                                                                             |

  Scenario: An Agent limit refuses a workflow script when pi has no subagent_launch to ask before each child, while its check reaches pi-subagents
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_workflow", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" described as "Runs the given task." with this body:
      """
      Run the task you are given and report what happened.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the runner.
      disallowed-tools: Agent
      ---

      Keep the runner idle.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool              | arguments                              |
      |       | subagent_workflow | {"script":"return 1;"}                 |
      |       | subagent_workflow | {"script":"return 1;","validate":true} |
      | Idle. |                   |                                        |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                  |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the runner idle.\n</skill> |
      | assistant   | tool call subagent_workflow {"script":"return 1;"}                                                                                                                                                                                                    |
      | tool result | subagent_workflow failed: Permission to use Agent has been denied.                                                                                                                                                                                    |
      | assistant   | tool call subagent_workflow {"script":"return 1;","validate":true}                                                                                                                                                                                    |
      | tool result | subagent_workflow returned: {"ok":true,"errors":[]}                                                                                                                                                                                                   |

  Scenario: An Agent limit refuses a refine and a steer that can start a child, while a stop and a steer that waits for the turn reach pi-subagents
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_refine,subagent_steer,subagent_stop", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the subagents.
      disallowed-tools: Agent
      ---

      Keep the subagents idle.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool            | arguments                                            |
      |       | subagent_refine | {"op":"refine","agent":"worker"}                     |
      |       | subagent_steer  | {"id":"run-1","message":"Go on."}                    |
      |       | subagent_stop   | {"ids":["run-1"]}                                    |
      |       | subagent_steer  | {"id":"run-1","message":"Go on.","mode":"follow_up"} |
      | Idle. |                 |                                                      |
    When the user prompts "/skill:demo-guard"
    Then the model call 5 receives these messages:
      | role        | text                                                                                                                                                                                                                                                     |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the subagents idle.\n</skill> |
      | assistant   | tool call subagent_refine {"op":"refine","agent":"worker"}                                                                                                                                                                                               |
      | tool result | subagent_refine failed: Permission to use Agent has been denied.                                                                                                                                                                                         |
      | assistant   | tool call subagent_steer {"id":"run-1","message":"Go on."}                                                                                                                                                                                               |
      | tool result | subagent_steer failed: Permission to use Agent has been denied.                                                                                                                                                                                          |
      | assistant   | tool call subagent_stop {"ids":["run-1"]}                                                                                                                                                                                                                |
      | tool result | subagent_stop failed: No stoppable async run found for 'run-1'.                                                                                                                                                                                          |
      | assistant   | tool call subagent_steer {"id":"run-1","message":"Go on.","mode":"follow_up"}                                                                                                                                                                            |
      | tool result | subagent_steer failed: No async run found for 'run-1'.                                                                                                                                                                                                   |

  Scenario: An Agent limit refuses a new schedule, a run of a schedule, and a project pane, while the lists of schedules and runs reach pi-subagents
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_schedule,subagent_project,subagent_status", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the subagents.
      disallowed-tools: Agent
      ---

      Keep the subagents idle.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool              | arguments                                         |
      |       | subagent_schedule | {"op":"create","script":"return 1;","every":"1h"} |
      |       | subagent_schedule | {"op":"run","id":"nightly"}                       |
      |       | subagent_project  | {"op":"open"}                                     |
      |       | subagent_schedule | {"op":"list"}                                     |
      |       | subagent_status   | {}                                                |
      | Idle. |                   |                                                   |
    When the user prompts "/skill:demo-guard"
    Then the model call 6 receives these messages:
      | role        | text                                                                                                                                                                                                                                                     |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the subagents idle.\n</skill> |
      | assistant   | tool call subagent_schedule {"op":"create","script":"return 1;","every":"1h"}                                                                                                                                                                            |
      | tool result | subagent_schedule failed: Permission to use Agent has been denied.                                                                                                                                                                                       |
      | assistant   | tool call subagent_schedule {"op":"run","id":"nightly"}                                                                                                                                                                                                  |
      | tool result | subagent_schedule failed: Permission to use Agent has been denied.                                                                                                                                                                                       |
      | assistant   | tool call subagent_project {"op":"open"}                                                                                                                                                                                                                 |
      | tool result | subagent_project failed: Permission to use Agent has been denied.                                                                                                                                                                                        |
      | assistant   | tool call subagent_schedule {"op":"list"}                                                                                                                                                                                                                |
      | tool result | subagent_schedule returned: No project schedules.                                                                                                                                                                                                        |
      | assistant   | tool call subagent_status {}                                                                                                                                                                                                                             |
      | tool result | subagent_status returned: Status target: active runs\nSpawn budget: unlimited\nActive async capacity: 0/unlimited used\nNo active async runs.                                                                                                            |

  Scenario: An Agent type limit refuses a refine, which starts the reviewer agent, while a resume that names no agent reaches pi-subagents
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_refine,subagent_resume", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the reviewer.
      disallowed-tools: Agent(reviewer)
      ---

      Keep the reviewer idle.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool            | arguments                         |
      |       | subagent_refine | {"op":"refine","agent":"worker"}  |
      |       | subagent_resume | {"id":"run-1","message":"Go on."} |
      | Idle. |                 |                                   |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                    |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the reviewer idle.\n</skill> |
      | assistant   | tool call subagent_refine {"op":"refine","agent":"worker"}                                                                                                                                                                                              |
      | tool result | subagent_refine failed: Agent type 'reviewer' has been denied by permission rule 'Agent(reviewer)' from command.                                                                                                                                        |
      | assistant   | tool call subagent_resume {"id":"run-1","message":"Go on."}                                                                                                                                                                                             |
      | tool result | subagent_resume failed: Async run id prefix 'run-1' is too short. Provide at least 8 characters.                                                                                                                                                        |

  @mcp
  Scenario: A skill that limits an MCP tool has the call refused before its PreToolUse hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | limitdemo | 1.0.0   |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__plugin_limitdemo_stub__echo
      ---

      Leave the stub alone.
      """
    Given the published plugin "limitdemo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event              | matcher                          |
      | before | PreToolUse         | mcp__plugin_limitdemo_stub__echo |
      | after  | PostToolUse        | mcp__plugin_limitdemo_stub__echo |
      | failed | PostToolUseFailure | mcp__plugin_limitdemo_stub__echo |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the stub mcp server "stub" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install limitdemo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub" of the plugin "limitdemo" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "limitdemo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub" of the plugin "limitdemo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "/skill:limitdemo-guard"
    Then the last model call receives this failed tool result:
      """
      Error: No such tool available: mcp__plugin_limitdemo_stub__echo
      """
    Then the hooks record no runs

  @adapter-only
  Scenario: A proxy call that names a limited MCP tool by its bare name is refused while one to another server runs (D-RG5-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | limitdemo | 1.0.0   |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__plugin_limitdemo_stub__echo
      ---

      Leave the stub alone.
      """
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "stub": { "stub": { "env": { "STUB_TAG": "stub" } } },
          "spare": { "stub": { "env": { "STUB_TAG": "spare" } } }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install limitdemo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "limitdemo"
    Given the mcp implementation has listed the tools of the stub mcp server "spare" of the plugin "limitdemo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                 |
      |       | mcp  | {"tool":"echo","args":{"text":"ping"}}                                    |
      |       | mcp  | {"tool":"echo","server":"plugin_limitdemo_spare_","args":{"text":"ping"}} |
      | Done. |      |                                                                           |
    When the user prompts "/skill:limitdemo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                     |
      | user        | <skill name="limitdemo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call mcp {"tool":"echo","args":{"text":"ping"}}                                                                                                                                                                                                     |
      | tool result | mcp failed: Error: No such tool available: echo                                                                                                                                                                                                          |
      | assistant   | tool call mcp {"tool":"echo","server":"plugin_limitdemo_spare_","args":{"text":"ping"}}                                                                                                                                                                  |
      | tool result | mcp returned: spare:echo:ping                                                                                                                                                                                                                            |

  @adapter-only
  Scenario: A proxy call that names a limited MCP tool whose own name holds two underscores is refused, also with an empty server (D-RG5-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | limitdemo | 1.0.0   |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__plugin_limitdemo_stub__files__read
      ---

      Leave the stub alone.
      """
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the stub mcp server "stub" for its hooks with tool "files__read"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install limitdemo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "limitdemo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                 |
      |       | mcp  | {"tool":"files__read","args":{"text":"ping"}}             |
      |       | mcp  | {"tool":"files__read","server":"","args":{"text":"ping"}} |
      | Done. |      |                                                           |
    When the user prompts "/skill:limitdemo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                     |
      | user        | <skill name="limitdemo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call mcp {"tool":"files__read","args":{"text":"ping"}}                                                                                                                                                                                              |
      | tool result | mcp failed: Error: No such tool available: files__read                                                                                                                                                                                                   |
      | assistant   | tool call mcp {"tool":"files__read","server":"","args":{"text":"ping"}}                                                                                                                                                                                  |
      | tool result | mcp failed: Error: No such tool available: files__read                                                                                                                                                                                                   |

  Scenario: A path rule refuses a read or a write of its file before the PreToolUse hooks while another file reads
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards a file.
      disallowed-tools: Read(./a.txt), Write(./c.txt)
      ---

      Leave a.txt unread and c.txt unwritten.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher |
      | before | PreToolUse | Read    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "a.txt" with the text "secret" for a tool hook
    Given the project holds the file "b.txt" with the text "open" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool  | arguments                            |
      |       | read  | {"path":"a.txt"}                     |
      |       | read  | {"path":"b.txt"}                     |
      |       | write | {"path":"c.txt","content":"changed"} |
      | Read. |       |                                      |
    When the user prompts "/skill:demo-guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                    |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave a.txt unread and c.txt unwritten.\n</skill> |
      | assistant   | tool call read {"path":"a.txt"}                                                                                                                                                                                                                                         |
      | tool result | read failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                                         |
      | assistant   | tool call read {"path":"b.txt"}                                                                                                                                                                                                                                         |
      | tool result | read returned: open                                                                                                                                                                                                                                                     |
      | assistant   | tool call write {"path":"c.txt","content":"changed"}                                                                                                                                                                                                                    |
      | tool result | write failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                                        |
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Read      | {tool use 1} | {"file_path":"{project dir}/b.txt"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A path rule refuses a read of its file in the spellings that pi's read tool opens
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the keys and a file.
      disallowed-tools:
        - Read(~/keys/**)
        - Read(./a b.txt)
      ---

      Leave the keys and a b.txt unread.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "a b.txt" with the text "secret" for a tool hook
    Given the project holds the file "b.txt" with the text "open" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | read | {"path":"~/keys/id.txt"} |
      |       | read | {"path":"file://{project dir}/a%E2%80%89b.txt"}        |
      |       | read | {"path":"b.txt"}         |
      | Read. |      |                          |
    When the user prompts "/skill:demo-guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                             |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave the keys and a b.txt unread.\n</skill> |
      | assistant   | tool call read {"path":"~/keys/id.txt"}                                                                                                                                                                                                                          |
      | tool result | read failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                                  |
      | assistant   | tool call read {"path":"file://{project dir}/a%E2%80%89b.txt"}                                                                                                                                                                                                                                 |
      | tool result | read failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                                  |
      | assistant   | tool call read {"path":"b.txt"}                                                                                                                                                                                                                                  |
      | tool result | read returned: open                                                                                                                                                                                                                                              |

  Scenario Outline: A path rule refuses a <call> that its pattern selects in Claude Code
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards a file.
      disallowed-tools: <rule>
      ---

      Leave the files that the rule names.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "<file>" with the text "secret" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool   | arguments   |
      |       | <call> | <arguments> |
      | Kept. |        |             |
    When the user prompts "/skill:demo-guard"
    Then the last model call receives this failed tool result:
      """
      File is in a directory that is denied by your permission settings.
      """

    Examples:
      | rule              | call  | file               | arguments                                 |
      | Edit(**/*.key)    | write | server.key         | {"path":"server.key","content":"changed"} |
      | Edit(src)         | write | src/a.txt          | {"path":"src/a.txt","content":"changed"}  |
      | Read(./secrets/*) | read  | secrets/deep/a.txt | {"path":"secrets/deep/a.txt"}             |
      | Read(secrets/**)  | read  | lib/secrets/a.txt  | {"path":"lib/secrets/a.txt"}              |
      | Read(*.k?y)       | read  | server.key         | {"path":"server.key"}                     |

  Scenario Outline: A path rule that ends in /** refuses a <call> of its folder as a whole
    Given pi runs with the scripted model and search tools
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards a folder.
      disallowed-tools: <rule>
      ---

      Leave the folder that the rule names.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "<file>" with the text "secret" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool   | arguments   |
      |       | <call> | <arguments> |
      | Kept. |        |             |
    When the user prompts "/skill:demo-guard"
    Then the last model call receives this failed tool result:
      """
      File is in a directory that is denied by your permission settings.
      """

    Examples:
      | rule               | call | file              | arguments                               |
      | Read(secrets/**)   | grep | secrets/a.txt     | {"pattern":"secret","path":"secrets"}   |
      | Read(secrets/**)   | find | lib/secrets/a.txt | {"pattern":"*","path":"lib/secrets"}    |
      | Read(./secrets/**) | find | secrets/a.txt     | {"pattern":"*.txt","path":"./secrets/"} |
      | Read(/lib/keys/**) | grep | lib/keys/a.txt    | {"pattern":"secret","path":"lib/keys"}  |

  Scenario: A Read path rule refuses an edit and a write of its file with Claude Code's texts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards a file.
      disallowed-tools: Read(./a.txt)
      ---

      Leave a.txt alone.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "a.txt" with the text "secret" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                                           |
      |       | edit  | {"path":"a.txt","edits":[{"oldText":"secret","newText":"changed"}]} |
      |       | write | {"path":"a.txt","content":"changed"}                                |
      |       | write | {"path":"b.txt","content":"changed"}                                |
      | Kept. |       |                                                                     |
    When the user prompts "/skill:demo-guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                               |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave a.txt alone.\n</skill> |
      | assistant   | tool call edit {"path":"a.txt","edits":[{"oldText":"secret","newText":"changed"}]}                                                                                                                                                                 |
      | tool result | edit failed: File is covered by a Read deny rule in your permission settings and cannot be edited.                                                                                                                                                 |
      | assistant   | tool call write {"path":"a.txt","content":"changed"}                                                                                                                                                                                               |
      | tool result | write failed: File is covered by a Read deny rule in your permission settings and cannot be written.                                                                                                                                               |
      | assistant   | tool call write {"path":"b.txt","content":"changed"}                                                                                                                                                                                               |
      | tool result | write returned: Successfully wrote to b.txt                                                                                                                                                                                                        |

  Scenario: A PreToolUse rewrite of a read into the file of a path rule is refused with the text of the rewrite
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards a file.
      disallowed-tools: Read(./a.txt)
      ---

      Leave a.txt unread.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | form   | output                                                                                     |
      | rewrite | PreToolUse | Read    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"file_path":"a.txt"}}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "a.txt" with the text "secret" for a tool hook
    Given the project holds the file "b.txt" with the text "open" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool | arguments        |
      |       | read | {"path":"b.txt"} |
      | Read. |      |                  |
    When the user prompts "/skill:demo-guard"
    Then the last model call receives this failed tool result:
      """
      PreToolUse hook for Read returned updatedInput that the tool refused: File is in a directory that is denied by your permission settings.
      The tool input from the model was valid; the hook's rewrite of it was not.
      """
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Read      | {tool use 1} | {"file_path":"{project dir}/b.txt"} | {project dir} |                 | rewrite   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A skill the model reads limits the tools of the rest of the run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Write
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                                                               |
      |       | read  | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md"} |
      |       | write | {"path":"notes.txt","content":"changed"}                                                |
      | Kept. |       |                                                                                         |
    When the user prompts "Guard the notes."
    Then the last model call receives this failed tool result:
      """
      Permission to use Write has been denied.
      """

  Scenario: A Skill limit refuses a plugin command the model runs and a skill it reads
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the plugin.
      disallowed-tools: Skill
      ---

      Run nothing of the plugin.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments                                                                                |
      |          | run_plugin_command | {"command":"demo:deploy"}                                                                |
      |          | read               | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"} |
      |          | read               | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"} |
      | Stopped. |                    |                                                                                          |
    When the user prompts "/skill:demo-guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nRun nothing of the plugin.\n</skill> |
      | assistant   | tool call run_plugin_command {"command":"demo:deploy"}                                                                                                                                                                                                     |
      | tool result | run_plugin_command failed: Permission to use Skill has been denied.                                                                                                                                                                                        |
      | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"}                                                                                                                                                    |
      | tool result | read failed: Permission to use Skill has been denied.                                                                                                                                                                                                      |
      | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"}                                                                                                                                                    |
      | tool result | read failed: Permission to use Skill has been denied.                                                                                                                                                                                                      |

  Scenario: A Skill name limit refuses a plugin command the model runs by its Claude Code name, which its Pi name shortens or its frontmatter name replaces
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the plugin.
      disallowed-tools: Skill(demo:demo-lint), Skill(demo:fancy)
      ---

      Run nothing of the plugin.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "demo-lint" with this command file:
      """
      ---
      description: Lints the branch.
      ---

      Lint the branch.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "ship" with this command file:
      """
      ---
      name: fancy
      description: Ships the branch.
      ---

      Ship the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments               |
      |          | run_plugin_command | {"command":"demo:lint"} |
      |          | run_plugin_command | {"command":"demo:ship"} |
      | Stopped. |                    |                         |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nRun nothing of the plugin.\n</skill> |
      | assistant   | tool call run_plugin_command {"command":"demo:lint"}                                                                                                                                                                                                       |
      | tool result | run_plugin_command failed: Skill execution blocked by permission rules                                                                                                                                                                                     |
      | assistant   | tool call run_plugin_command {"command":"demo:ship"}                                                                                                                                                                                                       |
      | tool result | run_plugin_command failed: Skill execution blocked by permission rules                                                                                                                                                                                     |

  Scenario: A Workflow limit refuses a call of pi-dynamic-workflows' workflow tool
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "scan" described as "Scans the project." that returns "Scan done."
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the project.
      disallowed-tools: Workflow
      ---

      Keep the project as it is.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool     | arguments            |
      |       | workflow | {"name":"demo:scan"} |
      | Kept. |          |                      |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                           |
      | user        | <skill name="demo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the project as it is.\n</skill> |
      | assistant   | tool call workflow {"name":"demo:scan"}                                                                                                                                                                                                        |
      | tool result | workflow failed: Permission to use Workflow has been denied.                                                                                                                                                                                   |

  Scenario: A background child refuses a tool that the run which started it limits
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event      | matcher |
      | write-guard | PreToolUse | Write   |
      | bash-guard  | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model as a pi-subagents background child that inherits this tool limits value:
      """
      ["Write","Bash(rm *)"]
      """
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                |
      |       | write | {"path":"notes.txt","content":"changed"} |
      |       | bash  | {"command":"rm -f marker"}               |
      | Done. |       |                                          |
    When the user prompts "tidy up"
    Then the model receives these calls:
      | call | role        | text                                                                                                                  |
      | 1    | user        | tidy up                                                                                                               |
      | 2    | user        | tidy up                                                                                                               |
      | 2    | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                              |
      | 2    | tool result | write failed: Error: No such tool available: write. write is disabled for this session, in subagents as well as here. |
      | 3    | user        | tidy up                                                                                                               |
      | 3    | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                              |
      | 3    | tool result | write failed: Error: No such tool available: write. write is disabled for this session, in subagents as well as here. |
      | 3    | assistant   | tool call bash {"command":"rm -f marker"}                                                                             |
      | 3    | tool result | bash failed: Permission to use Bash with command rm -f marker has been denied.                                        |
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                 | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"rm -f marker"} | {project dir} |                 | bash-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A background child that cannot read the tool limits it inherits refuses every tool call
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event      | matcher |
      | read-guard | PreToolUse | Read    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given pi runs with the scripted model as a pi-subagents background child that inherits this tool limits value:
      """
      not json
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments            |
      |       | read | {"path":"notes.txt"} |
      | Done. |      |                      |
    When the user prompts "read the notes"
    Then the model receives these calls:
      | call | role        | text                                                                                  |
      | 1    | user        | read the notes                                                                        |
      | 2    | user        | read the notes                                                                        |
      | 2    | assistant   | tool call read {"path":"notes.txt"}                                                   |
      | 2    | tool result | read failed: The inherited tool limits cannot be read, so every tool call is refused. |
    Then the hooks record no runs

  Scenario: A pi outside pi-subagents ignores the tool limits of the run that started it
    Given pi runs with the scripted model outside pi-subagents and inherits this tool limits value:
      """
      ["Write"]
      """
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                |
      |       | write | {"path":"notes.txt","content":"changed"} |
      | Done. |       |                                          |
    When the user prompts "write the notes"
    Then the model receives these calls:
      | call | role        | text                                                     |
      | 1    | user        | write the notes                                          |
      | 2    | user        | write the notes                                          |
      | 2    | assistant   | tool call write {"path":"notes.txt","content":"changed"} |
      | 2    | tool result | write returned: Successfully wrote to notes.txt          |

  Scenario: Two skills of one run hold both limits at the later level until the user stops the run with Escape
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      effort: low
      disallowed-tools: Write
      ---

      Keep the notes as they are.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      disallowed-tools: Bash(rm *)
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                                                                                           |
      |       | read  | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"}                            |
      |       | write | {"path":"notes.txt","content":"changed"}                                                                            |
      |       | bash  | {"command":"rm -f nofile"}                                                                                          |
      |       | bash  | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      |       | write | {"path":"notes.txt","content":"later"}                                                                              |
      |       | bash  | {"command":"rm -f nofile"}                                                                                          |
      | Done. |       |                                                                                                                     |
    When the user prompts "/skill:demo-guard" and interrupts the running tool once it has created "tool-running"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | low            |
      | 2    | high           |
      | 3    | high           |
      | 4    | high           |
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                         |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill>                                                                                  |
      | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"}                                                                                                                                                                                                                                      |
      | tool result | read returned: ---\nname: demo-review\ndescription: Reviews the change.\neffort: high\ndisallowed-tools: Bash(rm *)\npi-claude-marketplace: {"names":["demo:review","review"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nReview the change. |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                                                                                                     |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                                                                                                                                                                                                       |
      | assistant   | tool call bash {"command":"rm -f nofile"}                                                                                                                                                                                                                                                                                                    |
      | tool result | bash failed: Permission to use Bash with command rm -f nofile has been denied.                                                                                                                                                                                                                                                               |
    Then pi's thinking level is "medium"
    When the user prompts "Write the notes."
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 5    | medium         |
      | 6    | medium         |
      | 7    | medium         |
    Then the model call 7 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                         |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill>                                                                                  |
      | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"}                                                                                                                                                                                                                                      |
      | tool result | read returned: ---\nname: demo-review\ndescription: Reviews the change.\neffort: high\ndisallowed-tools: Bash(rm *)\npi-claude-marketplace: {"names":["demo:review","review"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nReview the change. |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                                                                                                     |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                                                                                                                                                                                                       |
      | assistant   | tool call bash {"command":"rm -f nofile"}                                                                                                                                                                                                                                                                                                    |
      | tool result | bash failed: Permission to use Bash with command rm -f nofile has been denied.                                                                                                                                                                                                                                                               |
      | assistant   | tool call bash {"command":"touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"}                                                                                                                                                                                                            |
      | tool result | bash failed: Command aborted                                                                                                                                                                                                                                                                                                                 |
      | assistant   |                                                                                                                                                                                                                                                                                                                                              |
      | user        | Write the notes.                                                                                                                                                                                                                                                                                                                             |
      | assistant   | tool call write {"path":"notes.txt","content":"later"}                                                                                                                                                                                                                                                                                       |
      | tool result | write returned: Successfully wrote to notes.txt                                                                                                                                                                                                                                                                                              |
      | assistant   | tool call bash {"command":"rm -f nofile"}                                                                                                                                                                                                                                                                                                    |
      | tool result | bash returned: (no output)                                                                                                                                                                                                                                                                                                                   |

  Scenario: A new session started during the run of a skill has the session level and no limit of the skill
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      effort: high
      disallowed-tools: Write
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply    | tool  | arguments                                                                                                          |
      |          | bash  | {"command":"touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      |          | write | {"path":"notes.txt","content":"changed"}                                                                           |
      | Written. |       |                                                                                                                    |
    When the user prompts "/skill:demo-guard" and starts a new pi session once the running tool has created "tool-running"
    Then pi's thinking level is "medium"
    When the user prompts "Write the notes."
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 2    | medium         |
      | 3    | medium         |
    Then the model call 3 receives these messages:
      | role        | text                                                     |
      | user        | Write the notes.                                         |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"} |
      | tool result | write returned: Successfully wrote to notes.txt          |

  Scenario: A skill that limits every tool has each call of its run refused, and the next prompt calls them again
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: "*"
      ---

      Touch nothing.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool                       | arguments              |
      |       | read                       | {"path":"notes.txt"}   |
      |       | bash                       | {"command":"echo one"} |
      |       | pi_claude_marketplace_list | {}                     |
      | Kept. |                            |                        |
      |       | bash                       | {"command":"echo one"} |
      | Done. |                            |                        |
    Given the user has prompted "/skill:demo-guard"
    When the user prompts "Go on."
    Then the model call 6 receives these messages:
      | role        | text                                                                                                                                                                                                                                           |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nTouch nothing.\n</skill> |
      | assistant   | tool call read {"path":"notes.txt"}                                                                                                                                                                                                            |
      | tool result | read failed: Permission to use Read has been denied.                                                                                                                                                                                           |
      | assistant   | tool call bash {"command":"echo one"}                                                                                                                                                                                                          |
      | tool result | bash failed: Permission to use Bash has been denied.                                                                                                                                                                                           |
      | assistant   | tool call pi_claude_marketplace_list {}                                                                                                                                                                                                        |
      | tool result | pi_claude_marketplace_list failed: Permission to use pi_claude_marketplace_list has been denied.                                                                                                                                               |
      | assistant   | Kept.                                                                                                                                                                                                                                          |
      | user        | Go on.                                                                                                                                                                                                                                         |
      | assistant   | tool call bash {"command":"echo one"}                                                                                                                                                                                                          |
      | tool result | bash returned: one\n                                                                                                                                                                                                                           |

  Scenario: A background child that inherits a limit on every tool has a call refused before its PreToolUse hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event      | matcher |
      | read-guard | PreToolUse | Read    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given pi runs with the scripted model as a pi-subagents background child that inherits this tool limits value:
      """
      ["*"]
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments            |
      |       | read | {"path":"notes.txt"} |
      | Done. |      |                      |
    When the user prompts "read the notes"
    Then the model receives these calls:
      | call | role        | text                                                                                                               |
      | 1    | user        | read the notes                                                                                                     |
      | 2    | user        | read the notes                                                                                                     |
      | 2    | assistant   | tool call read {"path":"notes.txt"}                                                                                |
      | 2    | tool result | read failed: Error: No such tool available: read. read is disabled for this session, in subagents as well as here. |
    Then the hooks record no runs

  @mcp
  Scenario: A skill that limits every MCP tool has a call of one refused before its PreToolUse hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | limitdemo | 1.0.0   |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__*
      ---

      Leave the stub alone.
      """
    Given the published plugin "limitdemo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event              | matcher                          |
      | before | PreToolUse         | mcp__plugin_limitdemo_stub__echo |
      | after  | PostToolUse        | mcp__plugin_limitdemo_stub__echo |
      | failed | PostToolUseFailure | mcp__plugin_limitdemo_stub__echo |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the stub mcp server "stub" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install limitdemo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub" of the plugin "limitdemo" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "limitdemo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub" of the plugin "limitdemo" through the mcp implementation with '{"text": "ping"}', then replies "Done."
    When the user prompts "/skill:limitdemo-guard"
    Then the last model call receives this failed tool result:
      """
      Error: No such tool available: mcp__plugin_limitdemo_stub__echo
      """
    Then the hooks record no runs

  @adapter-only
  Scenario: A proxy call that names its server is refused under a limit on every MCP tool (D-RG17-06)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | limitdemo | 1.0.0   |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__*
      ---

      Leave the stub alone.
      """
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "stub": { "stub": { "env": { "STUB_TAG": "stub" } } },
          "spare": { "stub": { "env": { "STUB_TAG": "spare" } } }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install limitdemo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "limitdemo"
    Given the mcp implementation has listed the tools of the stub mcp server "spare" of the plugin "limitdemo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                |
      |       | mcp  | {"tool":"echo","server":"plugin_limitdemo_stub_","args":{"text":"ping"}} |
      | Done. |      |                                                                          |
    When the user prompts "/skill:limitdemo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                     |
      | user        | <skill name="limitdemo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call mcp {"tool":"echo","server":"plugin_limitdemo_stub_","args":{"text":"ping"}}                                                                                                                                                                   |
      | tool result | mcp failed: Error: No such tool available: echo                                                                                                                                                                                                          |

  @adapter-only
  Scenario: A call of the user's own MCP tool, whose name has no mcp__, is refused under a limit on every MCP tool (D-RG17-06)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__*
      ---

      Leave the stub alone.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has configured the hooks' stub mcp server "srv" in the mcp-adapter.json file of the user scope
    Given the user has written these fields on the mcp server "srv" in the mcp-adapter.json file of the user scope:
      """
      { "directTools": true }
      """
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "srv" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool     | arguments       |
      |       | srv_echo | {"text":"ping"} |
      | Done. |          |                 |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                      |
      | user        | <skill name="demo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call srv_echo {"text":"ping"}                                                                                                                                                                                                        |
      | tool result | srv_echo failed: Error: No such tool available: srv_echo                                                                                                                                                                                  |

  @adapter-only
  Scenario: A call through the own proxy tool of a server with a long name is refused under a limit on its tool (D-RG5-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__a-server-that-the-user-gave-a-name-that-is-longer-than-usual__echo
      ---

      Leave the stub alone.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has configured the hooks' stub mcp server "a-server-that-the-user-gave-a-name-that-is-longer-than-usual" in the mcp-adapter.json file of the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "a-server-that-the-user-gave-a-name-that-is-longer-than-usual" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool                                                             | arguments                                  |
      |       | mcp___mcpns__h_a_server_that_the_user_gave_a_na_22ba8ad72e4703f9 | {"tool": "echo", "args": {"text": "ping"}} |
      | Done. |                                                                  |                                            |
    When the user prompts "/skill:demo-guard"
    Then the last model call receives this failed tool result:
      """
      Error: No such tool available: echo
      """

  Scenario: A skill that limits every tool with a bare * has each call of its run refused (D-RG17-09)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: *
      ---

      Touch nothing.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool                       | arguments              |
      |       | read                       | {"path":"notes.txt"}   |
      |       | bash                       | {"command":"echo one"} |
      |       | pi_claude_marketplace_list | {}                     |
      | Kept. |                            |                        |
    When the user prompts "/skill:demo-guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                           |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nTouch nothing.\n</skill> |
      | assistant   | tool call read {"path":"notes.txt"}                                                                                                                                                                                                            |
      | tool result | read failed: Permission to use Read has been denied.                                                                                                                                                                                           |
      | assistant   | tool call bash {"command":"echo one"}                                                                                                                                                                                                          |
      | tool result | bash failed: Permission to use Bash has been denied.                                                                                                                                                                                           |
      | assistant   | tool call pi_claude_marketplace_list {}                                                                                                                                                                                                        |
      | tool result | pi_claude_marketplace_list failed: Permission to use pi_claude_marketplace_list has been denied.                                                                                                                                               |

  Scenario: A skill whose argument hint YAML refuses still limits each tool of its list (D-RG17-09)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      argument-hint: [file] [note]
      disallowed-tools: [Read, Bash]
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given the scripted model plays these steps:
      | reply    | tool  | arguments                            |
      |          | read  | {"path":"notes.txt"}                 |
      |          | bash  | {"command":"echo one"}               |
      |          | write | {"path":"notes.txt","content":"new"} |
      | Written. |       |                                      |
    When the user prompts "/skill:demo-guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call read {"path":"notes.txt"}                                                                                                                                                                                                                         |
      | tool result | read failed: Permission to use Read has been denied.                                                                                                                                                                                                        |
      | assistant   | tool call bash {"command":"echo one"}                                                                                                                                                                                                                       |
      | tool result | bash failed: Permission to use Bash has been denied.                                                                                                                                                                                                        |
      | assistant   | tool call write {"path":"notes.txt","content":"new"}                                                                                                                                                                                                        |
      | tool result | write returned: Successfully wrote to notes.txt                                                                                                                                                                                                             |

  Scenario: A Skill name limit refuses a plugin command under a quoted key and after a blank line of the list (D-RG17-09)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the plugin.
      "disallowed-tools":
        - Skill(demo:lint)

        - Skill(demo:ship)
      ---

      Run nothing of the plugin.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "lint" with this command file:
      """
      ---
      description: Lints the branch.
      ---

      Lint the branch.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "ship" with this command file:
      """
      ---
      description: Ships the branch.
      ---

      Ship the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments               |
      |          | run_plugin_command | {"command":"demo:lint"} |
      |          | run_plugin_command | {"command":"demo:ship"} |
      | Stopped. |                    |                         |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nRun nothing of the plugin.\n</skill> |
      | assistant   | tool call run_plugin_command {"command":"demo:lint"}                                                                                                                                                                                                       |
      | tool result | run_plugin_command failed: Skill execution blocked by permission rules                                                                                                                                                                                     |
      | assistant   | tool call run_plugin_command {"command":"demo:ship"}                                                                                                                                                                                                       |
      | tool result | run_plugin_command failed: Skill execution blocked by permission rules                                                                                                                                                                                     |

  Scenario: A Skill name limit refuses a skill whose name cannot be read from a broken installation record (D-RG5-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the plugin.
      disallowed-tools: Skill(demo:review)
      ---

      Run nothing of the plugin.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the installation record of the project scope is not valid json
    Given the scripted model plays these steps:
      | reply    | tool | arguments                                                                                |
      |          | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"} |
      | Stopped. |      |                                                                                          |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nRun nothing of the plugin.\n</skill> |
      | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"}                                                                                                                                                    |
      | tool result | read failed: Skill execution blocked by permission rules                                                                                                                                                                                                   |

  Scenario: A queued skill keeps its limit when another extension sends a message with no delivery mode during the run (D-RG5-01)
    Given pi runs with the scripted model and an extension that sends a message with no delivery mode after each tool result, which pi refuses
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Write
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                                                                                           |
      |       | bash  | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      |       | write | {"path":"notes.txt","content":"changed"}                                                                            |
      | Kept. |       |                                                                                                                     |
    When the user prompts "check the build" and steers with "/skill:demo-guard" once the running tool has created "tool-running"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | check the build                                                                                                                                                                                                                                             |
      | assistant   | tool call bash {"command":"touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"}                                                                                                                           |
      | tool result | bash returned: (no output)                                                                                                                                                                                                                                  |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                    |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                                                                                                                      |

  Scenario Outline: A command rule judges <form> (D-RG5-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Bash(rm *)
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments   |
      |       | bash | <arguments> |
      | Done. |      |             |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call bash <arguments>                                                                                                                                                                                                                                  |
      | tool result | <result>                                                                                                                                                                                                                                                    |

    Examples:
      | form                                       | arguments                                                        | result                                                                                                           |
      | the command after a quoted heredoc         | {"command":"cat <<$'EOF'\\nkept\\nEOF\\nrm -f nofile"}           | bash failed: Permission to use Bash with command cat <<$'EOF'\nkept\nEOF\nrm -f nofile has been denied.          |
      | the command behind a quoted option         | {"command":"env \"A=1\" rm -f nofile"}                           | bash failed: Permission to use Bash with command env "A=1" rm -f nofile has been denied.                         |
      | a group in a branch, which runs            | {"command":"if true; then { echo kept; } fi"}                    | bash returned: kept\n                                                                                            |
      | the command after a redirected duration    | {"command":"timeout -- >f 5 rm -f nofile"}                       | bash failed: Permission to use Bash with command timeout -- >f 5 rm -f nofile has been denied.                   |
      | a command that a heredoc in a $(...) hides | {"command":"x=$(cat <<EOF\\nkept\\nEOF rm -f nofile)\\nEOF\\n)"} | bash failed: Permission to use Bash with command x=$(cat <<EOF\nkept\nEOF rm -f nofile)\nEOF\n) has been denied. |

  Scenario: A Skill name limit refuses a skill after a staged file of the plugin stops parsing (D-RG5-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the plugin.
      disallowed-tools: Skill(demo:review)
      ---

      Run nothing of the plugin.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the staged skill "demo-review" of the project scope no longer parses
    Given the scripted model plays these steps:
      | reply    | tool | arguments                                                                                |
      |          | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"} |
      | Stopped. |      |                                                                                          |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nRun nothing of the plugin.\n</skill> |
      | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"}                                                                                                                                                    |
      | tool result | read failed: Skill execution blocked by permission rules                                                                                                                                                                                                   |

  @adapter-only
  Scenario: A limit on a tool of a server that runs without an entry holds for each way to call it, while another server's tool runs (D-PO5-04, D-RG5-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | limitdemo | 1.0.0   |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "limitdemo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__plugin_limitdemo_stub__echo
      ---

      Leave the stub alone.
      """
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "stub": { "stub": { "plugin": "${user_config.token}/limitdemo", "env": { "STUB_TAG": "stub" } } },
          "spare": { "stub": { "plugin": "${user_config.token}/limitdemo", "env": { "STUB_TAG": "spare" } } }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install limitdemo@fixtures --scope user --config token=core-7", which did not fail
    Given the user has turned on pi's tool search
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "core-7/limitdemo"
    Given the mcp implementation has listed the tools of the stub mcp server "spare" of the plugin "core-7/limitdemo"
    Given the scripted model plays these steps:
      | reply | tool                              | arguments                                                                |
      |       | mcp__plugin_limitdemo_stub_       | {"tool":"echo","args":{"text":"ping"}}                                   |
      |       | mcp                               | {"tool":"echo","server":"plugin_limitdemo_stub_","args":{"text":"ping"}} |
      |       | tool_search                       | {"query":"mcp__plugin_limitdemo_stub___echo","limit":1}                  |
      |       | mcp__plugin_limitdemo_stub___echo | {"text":"ping"}                                                          |
      |       | mcp__plugin_limitdemo_spare_      | {"tool":"echo","args":{"text":"ping"}}                                   |
      | Done. |                                   |                                                                          |
    When the user prompts "/skill:limitdemo-guard"
    Then the model call 6 receives these messages:
      | role        | text                                                                                                                                                                                                                                                     |
      | user        | <skill name="limitdemo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call mcp__plugin_limitdemo_stub_ {"tool":"echo","args":{"text":"ping"}}                                                                                                                                                                             |
      | tool result | mcp__plugin_limitdemo_stub_ failed: Error: No such tool available: echo                                                                                                                                                                                  |
      | assistant   | tool call mcp {"tool":"echo","server":"plugin_limitdemo_stub_","args":{"text":"ping"}}                                                                                                                                                                   |
      | tool result | mcp failed: Error: No such tool available: echo                                                                                                                                                                                                          |
      | assistant   | tool call tool_search {"query":"mcp__plugin_limitdemo_stub___echo","limit":1}                                                                                                                                                                            |
      | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_limitdemo_stub___echo: Echoes the text it is given.                                                                                                          |
      | assistant   | tool call mcp__plugin_limitdemo_stub___echo {"text":"ping"}                                                                                                                                                                                              |
      | tool result | mcp__plugin_limitdemo_stub___echo failed: Error: No such tool available: mcp__plugin_limitdemo_stub___echo                                                                                                                                               |
      | assistant   | tool call mcp__plugin_limitdemo_spare_ {"tool":"echo","args":{"text":"ping"}}                                                                                                                                                                            |
      | tool result | mcp__plugin_limitdemo_spare_ returned: spare:echo:ping                                                                                                                                                                                                   |
    Then the hooks' stub mcp server "stub" of the plugin "core-7/limitdemo" has received no tool call
    Then the hooks' stub mcp server "spare" of the plugin "core-7/limitdemo" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"ping"} |

  Scenario Outline: The rule <rule> in a skill's disallowed-tools refuses the start that it names
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" described as "Runs the given task." with this body:
      """
      Run the task you are given and report what happened.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      ---

      Deploy the branch.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the plugin.
      disallowed-tools: <rule>
      ---

      Start nothing of the plugin.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool   | arguments   |
      |          | <tool> | <arguments> |
      | Stopped. |        |             |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                         |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nStart nothing of the plugin.\n</skill> |
      | assistant   | tool call <tool> <arguments>                                                                                                                                                                                                                                 |
      | tool result | <tool> failed: <refusal>                                                                                                                                                                                                                                     |

    Examples:
      | rule                      | tool               | arguments                                                              | refusal                                                                                       |
      | Agent(model:opus)         | subagent           | {"agent":"demo:runner","task":"Review.","model":"opus","async":false}  | Permission to use Agent with model:opus has been denied.                                      |
      | Agent(isolation:worktree) | subagent           | {"agent":"demo:runner","task":"Review.","worktree":true,"async":false} | Permission to use Agent with isolation:worktree has been denied.                              |
      | Task(demo:runner)         | subagent           | {"agent":"demo:runner","task":"Run the tests.","async":false}          | Agent type 'demo:runner' has been denied by permission rule 'Task(demo:runner)' from command. |
      | Task                      | subagent           | {"agent":"demo:runner","task":"Run the tests.","async":false}          | Permission to use Agent has been denied.                                                      |
      | Skill(demo:deploy)        | run_plugin_command | {"command":"demo:deploy"}                                              | Skill execution blocked by permission rules                                                   |
      | Skill(demo:deploy *)      | run_plugin_command | {"command":"demo:deploy","args":"staging"}                             | Skill execution blocked by permission rules                                                   |

  @adapter-only
  Scenario Outline: The rule <rule> refuses <tool> on <server> through the MCP gateway (D-CPL16-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | limitdemo | 1.0.0   |
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__plugin_limitdemo_<rule>
      ---

      Leave the stub alone.
      """
    Given the published plugin "limitdemo" of the marketplace "fixtures" has the stub mcp server "<server>" for its hooks with tool "<tool>"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install limitdemo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "<server>" of the plugin "limitdemo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                      |
      |       | mcp  | {"tool":"<tool>","server":"plugin_limitdemo_<server>_","args":{"text":"ping"}} |
      | Done. |      |                                                                                |
    When the user prompts "/skill:limitdemo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                     |
      | user        | <skill name="limitdemo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/limitdemo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call mcp {"tool":"<tool>","server":"plugin_limitdemo_<server>_","args":{"text":"ping"}}                                                                                                                                                             |
      | tool result | mcp failed: Error: No such tool available: <tool>                                                                                                                                                                                                        |

    Examples:
      | rule              | server      | tool        |
      | stub__files__*    | stub        | files__read |
      | stub__*           | stub__files | read        |
      | stub              | stub__files | read        |
      | stub__files       | stub__files | read        |
      | stub__files__read | stub__files | read        |

  @adapter-only
  Scenario Outline: A skill refuses a direct tool of the user's MCP server
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__<server>__echo
      ---

      Leave the stub alone.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has configured the hooks' stub mcp server "<server>" in the mcp-adapter.json file of the user scope
    Given the user has written these fields on the mcp server "<server>" in the mcp-adapter.json file of the user scope:
      """
      { "directTools": true, "toolPrefix": "<prefix>" }
      """
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "<server>" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool   | arguments       |
      |       | <name> | {"text":"ping"} |
      | Done. |        |                 |
      |       | <name> | {"text":"ping"} |
      | Done. |        |                 |
    When the user prompts "/skill:demo-guard"
    Then the model call 1 is offered the tool "<name>"
    Then the last model call receives this failed tool result:
      """
      Error: No such tool available: <name>
      """
    Then the hooks' stub mcp server "<server>" of the plugin "user" has received no tool call
    When the user prompts "Call it again."
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                      |
      | user        | <skill name="demo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call <name> {"text":"ping"}                                                                                                                                                                                                          |
      | tool result | <name> failed: Error: No such tool available: <name>                                                                                                                                                                                      |
      | assistant   | Done.                                                                                                                                                                                                                                     |
      | user        | Call it again.                                                                                                                                                                                                                            |
      | assistant   | tool call <name> {"text":"ping"}                                                                                                                                                                                                          |
      | tool result | <name> returned: echo:ping                                                                                                                                                                                                                |
    Then the hooks' stub mcp server "<server>" of the plugin "user" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"ping"} |

    Examples:
      | server  | prefix | name          |
      | srv     | server | srv_echo      |
      | srv     | mcp    | mcp__srv_echo |
      | srv-mcp | short  | srv_echo      |

  @adapter-only
  Scenario: A skill refuses a named tool through the user's MCP gateway
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: mcp__srv__echo
      ---

      Leave the stub alone.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has configured the hooks' stub mcp server "srv" in the mcp-adapter.json file of the user scope
    Given the user has configured the hooks' stub mcp server "spare" in the mcp-adapter.json file of the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "srv" of the plugin "user"
    Given pi-mcp-adapter has listed the hooks' stub mcp server "spare" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                               |
      |       | mcp  | {"tool":"echo","server":"srv","args":{"text":"ping"}}   |
      |       | mcp  | {"tool":"echo","server":"spare","args":{"text":"ping"}} |
      | Done. |      |                                                         |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                      |
      | user        | <skill name="demo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call mcp {"tool":"echo","server":"srv","args":{"text":"ping"}}                                                                                                                                                                       |
      | tool result | mcp failed: Error: No such tool available: echo                                                                                                                                                                                           |
      | assistant   | tool call mcp {"tool":"echo","server":"spare","args":{"text":"ping"}}                                                                                                                                                                     |
      | tool result | mcp returned: echo:ping                                                                                                                                                                                                                   |
    Then the hooks' stub mcp server "srv" of the plugin "user" has received no tool call
    Then the hooks' stub mcp server "spare" of the plugin "user" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"ping"} |

  Scenario: A saved session passes the skill's tool and file limits to its foreground agent
    Given pi saves the session with the scripted model and the agent hook companion
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" described as "Runs the given task." with this body:
      """
      Run the task you are given and report what happened.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the runner.
      disallowed-tools: Bash(echo *), Read(/private/**)
      ---

      Check the files without a shell.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "private/key.txt" with the text "secret" for a tool hook
    Given the project holds the file "open.txt" with the text "public" for a tool hook
    Given the scripted model plays these steps:
      | reply    | tool     | arguments                                                       |
      |          | subagent | {"agent":"demo:runner","task":"Check the files.","async":false} |
      |          | bash     | {"command":"echo changed > out.txt"}                            |
      |          | read     | {"path":"private/key.txt"}                                      |
      |          | read     | {"path":"open.txt"}                                             |
      | Public.  |          |                                                                 |
      | Checked. |          |                                                                 |
    When the user prompts "/skill:demo-guard"
    Then the project has no file "out.txt"
    Then the model call 5 receives these messages:
      | role        | text                                                                                     |
      | user        | task Check the files.                                                                    |
      | assistant   | tool call bash {"command":"echo changed > out.txt"}                                      |
      | tool result | bash failed: Permission to use Bash with command echo changed > out.txt has been denied. |
      | assistant   | tool call read {"path":"private/key.txt"}                                                |
      | tool result | read failed: File is in a directory that is denied by your permission settings.          |
      | assistant   | tool call read {"path":"open.txt"}                                                       |
      | tool result | read returned: public                                                                    |

  @adapter-only
  Scenario Outline: A skill permits an MCP call whose name only looks like a denied tool
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the stub.
      disallowed-tools: <rule>
      ---

      Leave the stub alone.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has configured the hooks' stub mcp server "<server>" in the mcp-adapter.json file of the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "<server>" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool    | arguments   |
      |       | <route> | <arguments> |
      | Done. |         |             |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                      |
      | user        | <skill name="demo-guard" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave the stub alone.\n</skill> |
      | assistant   | tool call <route> <arguments>                                                                                                                                                                                                             |
      | tool result | <route> returned: echo:ping                                                                                                                                                                                                               |
    Then the hooks' stub mcp server "<server>" of the plugin "user" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"ping"} |

    Examples:
      | rule           | server   | route         | arguments                                             |
      | mcp__srv__cho  | srv      | mcp           | {"tool":"echo","server":"srv","args":{"text":"ping"}} |
      | mcp__srv__echo | srv_echo | mcp__srv_echo | {"tool":"echo","args":{"text":"ping"}}                |
      | mcp__srv__cho  | srv      | mcp__srv      | {"tool":"echo","args":{"text":"ping"}}                |

  Scenario: A foreground agent keeps its parent skill's file limits in a hook-selected folder
    Given the project is a git repository with one commit
    Given pi saves the session with the scripted model and the agent hook companion
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task. |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Keep the project key private.
      disallowed-tools: Read(/private/**)
      ---

      Review the notes.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has a worktree hook that prints the project folder "review" last and exits with code 0 and stderr ""
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "private/key" with the text "secret" for a tool hook
    Given the project holds the file "review/notes" with the text "visible" for a tool hook
    Given the scripted model plays these steps:
      | reply     | tool     | arguments                                                                          |
      |           | subagent | {"agent":"demo:reviewer","task":"Review the notes.","async":false,"worktree":true} |
      |           | read     | {"path":"../private/key"}                                                         |
      |           | read     | {"path":"notes"}                                                                  |
      | Reviewed. |          |                                                                                   |
      | Done.     |          |                                                                                   |
    When the user prompts "/skill:demo-guard"
    Then the worktree hook receives one request with hook_event_name and a short name
    Then the model call 4 receives these messages:
      | role        | text                                                                            |
      | user        | task Review the notes.                                                          |
      | assistant   | tool call read {"path":"../private/key"}                                        |
      | tool result | read failed: File is in a directory that is denied by your permission settings. |
      | assistant   | tool call read {"path":"notes"}                                                 |
      | tool result | read returned: visible                                                          |
