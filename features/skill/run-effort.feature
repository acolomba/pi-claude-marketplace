Feature: Skill run effort

  Protects the thinking level of a run that a typed skill starts: each model call of the run uses
  the skill's frontmatter effort, and the next prompt uses the session's level again. A local
  marketplace and a scripted model that reasons stand in for published and real ones.

  Scenario: A typed skill with an effort runs each model call of its run at that thinking level
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments               |
      |           | bash | {"command":"printf ok"} |
      | Reviewed. |      |                         |
    When the user prompts "/skill:demo-review"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | high           |

  Scenario: A typed skill with an effort leaves the level of a model that cannot think alone
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     |
      | Reviewed. |
    When the user prompts "/skill:demo-review"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | off            |
    Then pi's thinking level is "off"
    Then the session holds no entry of the type "claude-run-settings"

  Scenario: The prompt after a skill with an effort runs at the session thinking level
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments               |
      |           | bash | {"command":"printf ok"} |
      | Reviewed. |      |                         |
      | Done.     |      |                         |
    Given the user has prompted "/skill:demo-review"
    When the user prompts "Thanks."
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 3    | medium         |

  Scenario: A skill body shows the effort of its own frontmatter
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: low
      ---

      Effort is ${CLAUDE_EFFORT}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     |
      | Reviewed. |
    When the user prompts "/skill:demo-review"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                              |
      | 1    | user | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nEffort is low.\n</skill> |

  Scenario: A skill effort that the model lacks goes down to the nearest level it supports
    Given pi runs with a scripted model that reasons and the extra model "lean" that lacks the thinking level "low"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: low
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     |
      | Reviewed. |
    When the user switches the model to "lean" and prompts "/skill:demo-review"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | minimal        |

  Scenario: A skill level does not outlive a pi process killed during the run of the skill
    Given pi runs with a scripted model that reasons and saves its session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
    Given pi's process has died during the run of the prompt "/skill:demo-review", once its tool created "tool-running"
    When the user starts pi again after the crash and continues the last session
    Then pi's thinking level is "medium"

  Scenario: A model switch during the run of a skill still gives the session its level back
    Given pi runs with a scripted model that reasons and the extra model "lean" that lacks the thinking level "high"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "low"
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                                           |
      |           | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      | Reviewed. |      |                                                                                                                     |
    When the user prompts "/skill:demo-review" and switches the model to "lean" once the running tool has created "tool-running"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | medium         |
    Then pi's thinking level is "low"

  Scenario: The level comes back after the user stops the run of a skill with Escape
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
    When the user prompts "/skill:demo-review" and interrupts the running tool once it has created "tool-running"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
    Then pi's thinking level is "medium"

  Scenario: The level comes back after the run of a skill fails
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply | error                 |
      |       | Invalid request (400) |
    When the user prompts "/skill:demo-review"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
    Then pi's thinking level is "medium"

  Scenario: A message queued during the run of a skill keeps its level
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                                           |
      |           | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      | Reviewed. |      |                                                                                                                     |
    When the user prompts "/skill:demo-review" and steers with "also check the tests" once the running tool has created "tool-running"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | high           |

  Scenario: A skill typed while a run goes on starts its level at its own message
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                                           |
      |           | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      | Reviewed. |      |                                                                                                                     |
    When the user prompts "check the build" and steers with "/skill:demo-review" once the running tool has created "tool-running"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | medium         |
      | 2    | high           |
    Then pi's thinking level is "medium"

  Scenario: A Stop hook block keeps the level of the skill for the continued run
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event | matcher | form   | on reentry | output                                    |
      | guard | Stop  |         | script | allow      | {"decision":"block","reason":"try again"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     |
      | Done.     |
      | Reviewed. |
    When the user prompts "/skill:demo-review" and the stop hooks continue the run
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | high           |

  Scenario: A level the user chooses during the run of a skill stays after it
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                                           |
      |           | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      | Reviewed. |      |                                                                                                                     |
    When the user prompts "/skill:demo-review" and sets the thinking level "low" once the running tool has created "tool-running"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | low            |
    Then pi's thinking level is "low"

  Scenario: A skill the model reads sets its effort from the next model call
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                |
      |           | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"} |
      | Reviewed. |      |                                                                                          |
    When the user prompts "Review the change."
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | medium         |
      | 2    | high           |
    Then pi's thinking level is "medium"

  Scenario: A compaction during the run of a skill keeps the level and the limits of the skill
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      disallowed-tools: Write
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply      | tool  | arguments                                | error                                              |
      |            | bash  | {"command":"printf ok"}                  |                                                    |
      |            |       |                                          | prompt is too long: 200000 tokens > 128000 maximum |
      | Summary A. |       |                                          |                                                    |
      |            | write | {"path":"notes.txt","content":"changed"} |                                                    |
      | Reviewed.  |       |                                          |                                                    |
    When the user prompts "/skill:demo-review"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | high           |
      | 3    | high           |
      | 4    | high           |
      | 5    | high           |
    Then the model call 5 receives these messages:
      | role        | text                                                                                                                                                                                    |
      | user        | The conversation history before this point was compacted into the following summary:\n\n<summary>\nNo prior history.\n\n---\n\n**Turn Context (split turn):**\n\nSummary A.\n</summary> |
      | assistant   | tool call bash {"command":"printf ok"}                                                                                                                                                  |
      | tool result | bash returned: ok                                                                                                                                                                       |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                                                  |
    Then pi's thinking level is "medium"

  Scenario: A typed skill whose hooks value is not a mapping still runs at its effort
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      effort: high
      hooks: run-checks.sh
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments               |
      |           | bash | {"command":"printf ok"} |
      | Reviewed. |      |                         |
    When the user prompts "/skill:demo-review"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | high           |

  Scenario: A skill keeps the effort it takes from a yaml alias of its original name
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      default: &level low
      name: &level high
      description: Reviews the change.
      effort: *level
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments               |
      |           | bash | {"command":"printf ok"} |
      | Reviewed. |      |                         |
    When the user prompts "/skill:demo-high"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | high           |

  Scenario: Ultrathink in a skill asks for deeper reasoning and keeps the session thinking level
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews the change." with this body:
      """
      Review the change. ultrathink
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     |
      | Reviewed. |
    When the user prompts "/skill:demo-review"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                               |
      | 1    | user | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nReview the change. ultrathink\n\nThink deeply about this task before answering.\n</skill> |
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | medium         |
    Then pi's thinking level is "medium"
