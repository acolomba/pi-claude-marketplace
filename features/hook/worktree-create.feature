Feature: Hook worktree create

  An installed hook chooses where pi-subagents runs a child that requests a worktree.
  A scripted model calls the real companion in a local git repository.
  A local server answers the HTTP hook.

  Background:
    Given the project is a git repository with one commit
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task. |

  Scenario: A WorktreeCreate hook chooses the folder for a subagent
    Given the published plugin "demo" of the marketplace "fixtures" has a worktree hook that prints the project folder "review" last and exits with code 0 and stderr ""
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"worktree":true} |
      |                                 | bash     | {"command":"pwd"}                                                                   |
      | The README has no problems.     |          |                                                                                     |
      | The reviewer found no problems. |          |                                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the worktree hook receives one request with hook_event_name and a short name
    Then the model call 3 receives these messages:
      | role        | text                                  |
      | user        | task Review the README.               |
      | assistant   | tool call bash {"command":"pwd"}      |
      | tool result | bash returned: {project dir}/review\n |

  Scenario: An HTTP WorktreeCreate hook chooses the folder for a subagent
    Given the http hook server listens for requests
    Given the http hook server answers at "/create" with status 200 and "application/json" containing '{"continue":false,"hookSpecificOutput":{"hookEventName":"WorktreeCreate","worktreePath":"review"}}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name   | event          | matcher | type | url                       |
      | create | WorktreeCreate |         | http | {http hook server}/create |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                           |
      |                                 | bash     | {"command":"mkdir review"}                                                          |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"worktree":true} |
      |                                 | bash     | {"command":"pwd"}                                                                   |
      | The README has no problems.     |          |                                                                                     |
      | The reviewer found no problems. |          |                                                                                     |
    When the user prompts "Create the review folder and ask the reviewer to check the README."
    Then the model call 4 receives these messages:
      | role        | text                                  |
      | user        | task Review the README.               |
      | assistant   | tool call bash {"command":"pwd"}      |
      | tool result | bash returned: {project dir}/review\n |

  Scenario: A failed WorktreeCreate hook stops the subagent
    Given the published plugin "demo" of the marketplace "fixtures" has a worktree hook that prints the project folder "review" last and exits with code 1 and stderr "creation failed"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"worktree":true} |
      | The reviewer could not run. |          |                                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the worktree hook receives one request with hook_event_name and a short name
    Then the model receives these calls:
      | call | role        | text                                                                                                   |
      | 1    | user        | Ask the reviewer to check the README.                                                                  |
      | 2    | user        | Ask the reviewer to check the README.                                                                  |
      | 2    | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false,"worktree":true} |
      | 2    | tool result | subagent failed: WorktreeCreate hook error: creation failed                                                                       |

  Scenario: An agent limit stops the call before a worktree hook creates a folder
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the runner.
      disallowed-tools: Agent(demo:reviewer)
      ---

      Keep the runner idle.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has a worktree hook that prints the project folder "review" last and exits with code 0 and stderr ""
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                                     |
      |       | subagent | {"agent":"demo:reviewer","task":"Run the tests.","async":false,"worktree":true} |
      | Idle. |          |                                                               |
    When the user prompts "/skill:demo-guard"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                  |
      | 1    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the runner idle.\n</skill> |
      | 2    | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the runner idle.\n</skill> |
      | 2    | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Run the tests.","async":false,"worktree":true}                                                                                                                                                                      |
      | 2    | tool result | subagent failed: Agent type 'demo:reviewer' has been denied by permission rule 'Agent(demo:reviewer)' from command.                                                                                                                                       |
    Then the hooks record no runs

  Scenario: A skill retries only the WorktreeCreate hook that returned an invalid directory
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with these hooks, each recording its runs:
      | name   | event          | matcher | form   | output | once |
      | first  | WorktreeCreate |         | script | .      | true |
      | create | WorktreeCreate |         | script | review | true |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "other" with these hooks, each recording its runs:
      | name   | event          | matcher | form   | exit code |
      | unused | WorktreeCreate |         | script | 2         |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"worktree":true} |
      |                                 | bash     | {"command":"mkdir review"}                                                          |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"worktree":true} |
      |                                 | bash     | {"command":"pwd"}                                                                   |
      | The README has no problems.     |          |                                                                                     |
      | The reviewer found no problems. |          |                                                                                     |
    When the user prompts "/skill:demo-review"
    Then the model call 2 receives these messages:
      | role        | text |
      | user        | <skill name="demo-review" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-review.\n\nFollow the task.\n</skill> |
      | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false,"worktree":true} |
      | tool result | subagent failed: WorktreeCreate must return a safe, accessible directory. |
    Then the model call 5 receives these messages:
      | role        | text                                  |
      | user        | task Review the README.               |
      | assistant   | tool call bash {"command":"pwd"}      |
      | tool result | bash returned: {project dir}/review\n |
    Then the worktree hooks record these runs by request:
      | request | hook   |
      | 1       | create |
      | 1       | first  |
      | 2       | create |
