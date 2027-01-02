Feature: Agent worktree isolation

  A plugin agent can request a separate worktree in its frontmatter.
  A scripted model calls pi-subagents in a local git repository with or without a hook.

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
      | file        | name     | description                    | isolation | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | worktree  | Review the files named in the task. |

  Scenario: A WorktreeCreate hook selects the directory for an agent with worktree isolation
    Given the published plugin "demo" of the marketplace "fixtures" has a worktree hook that prints the project folder "review" last and exits with code 0 and stderr ""
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply            | tool     | arguments                                                          |
      |                  | subagent | {"agent":"demo:reviewer","task":"Write the review.","async":false} |
      |                  | bash     | {"command":"pwd"}                                                  |
      | Review complete. |          |                                                                    |
      | Done.            |          |                                                                    |
    When the user prompts "Ask the reviewer to write the review."
    Then the worktree hook receives one request with hook_event_name and a short name
    Then the model call 3 receives these messages:
      | role        | text                                  |
      | user        | task Write the review.                |
      | assistant   | tool call bash {"command":"pwd"}      |
      | tool result | bash returned: {project dir}/review\n |

  Scenario: An agent with worktree isolation writes in a linked git worktree when no hook is installed
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply            | tool     | arguments                                                                              |
      |                  | subagent | {"agent":"demo:reviewer","task":"Write the review.","async":false}                     |
      |                  | bash     | {"command":"echo draft > review.txt && cat review.txt && test -f .git && echo linked"} |
      | Review complete. |          |                                                                                        |
      | Done.            |          |                                                                                        |
    When the user prompts "Ask the reviewer to write the review."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                  |
      | user        | task Write the review.                                                                                |
      | assistant   | tool call bash {"command":"echo draft > review.txt && cat review.txt && test -f .git && echo linked"} |
      | tool result | bash returned: draft\nlinked\n                                                                        |
    Then the project has no file "review.txt"
