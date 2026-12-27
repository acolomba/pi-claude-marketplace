Feature: Skill run model

  Protects the model of a run that a typed skill starts: each model call of the run uses the model
  that the skill's frontmatter names, and the next prompt uses the session's model and level again.
  A local marketplace and a scripted model stand in for published and real ones.

  Scenario Outline: A typed skill with a model runs each model call of its run on that model
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: <model value>
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool | arguments               |
      |           | bash | {"command":"printf ok"} |
      | Reviewed. |      |                         |
    When the user prompts "/skill:demo-review"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | <model>               |
      | 2    | <model>               |

    Examples:
      | model value      | model                 |
      | haiku            | faux/claude-haiku-5-5 |
      | claude-haiku-5-5 | faux/claude-haiku-5-5 |
      | inherit          | faux/faux-1           |

  Scenario Outline: A typed skill whose model is an alias runs on the newest model of the family
    Given pi runs with the scripted model and the extra models "<older model>" and "<newer model>"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: <model value>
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
    Then the model calls run on these models:
      | call | model   |
      | 1    | <model> |

    Examples:
      | model value | older model       | newer model       | model                  |
      | opus        | claude-opus-5-5   | claude-opus-5-6   | faux/claude-opus-5-6   |
      | best        | claude-opus-5-5   | claude-opus-5-6   | faux/claude-opus-5-6   |
      | " OPUS "    | claude-opus-5-5   | claude-opus-5-6   | faux/claude-opus-5-6   |
      | sonnet      | claude-sonnet-5-5 | claude-sonnet-5-6 | faux/claude-sonnet-5-6 |
      | opusplan    | claude-sonnet-5-5 | claude-sonnet-5-6 | faux/claude-sonnet-5-6 |

  Scenario Outline: A typed skill runs on the next older model of the family when pi lacks the one that its model names
    Given pi runs with the scripted model and the extra models "<first model>" and "<second model>"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: <model value>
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
    Then the turn reports no diagnostic
    Then the model calls run on these models:
      | call | model   |
      | 1    | <model> |

    Examples:
      | model value     | first model       | second model    | model                |
      | opus            | claude-opus-4-7   | claude-opus-4-8 | faux/claude-opus-4-8 |
      | claude-opus-5-5 | claude-opus-4-8   | claude-opus-5   | faux/claude-opus-5   |
      | sonnet          | claude-sonnet-4-6 | claude-sonnet-5 | faux/claude-sonnet-5 |
      | claude-opus-4-7 | claude-opus-4-6   | claude-opus-4-8 | faux/claude-opus-4-6 |

  Scenario: A typed skill runs on an older model of the session's provider when another provider with a key has a newer one
    Given pi runs with the scripted model, the extra model "claude-opus-5-5", and a provider "other" with a key that offers the model "claude-opus-5-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: opus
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
    Then the turn reports no diagnostic
    Then the model calls run on these models:
      | call | model                |
      | 1    | faux/claude-opus-5-5 |

  Scenario: A typed skill that names a retired Opus runs on the newest Opus
    Given pi runs with the scripted model and the extra models "claude-opus-4-8" and "claude-opus-5-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: claude-opus-4-1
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
    Then the turn reports no diagnostic
    Then the model calls run on these models:
      | call | model                |
      | 1    | faux/claude-opus-5-6 |

  Scenario: The prompt after a typed skill with a model runs on the session's model
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool | arguments               |
      |           | bash | {"command":"printf ok"} |
      | Reviewed. |      |                         |
      | Done.     |      |                         |
    Given the user has prompted "/skill:demo-review"
    When the user prompts "Thanks."
    Then the model calls run on these models:
      | call | model       |
      | 3    | faux/faux-1 |

  Scenario: A typed skill with a model and an effort that the model lacks runs at the nearest lower level of that model and gives the session its level back
    Given pi runs with a scripted model that reasons and the extra model "claude-haiku-5-5" that lacks the thinking level "high"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "low"
    Given the scripted model plays these steps:
      | reply     |
      | Reviewed. |
    When the user prompts "/skill:demo-review"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | medium         |
    Then pi's thinking level is "low"

  Scenario: A skill that the model reads runs on the session's model whatever model its frontmatter names
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                |
      |           | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md"} |
      | Reviewed. |      |                                                                                          |
    When the user prompts "Review the change."
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |

  Scenario: A second typed skill with a model during the run of the first gives the session the model from before the first
    Given pi runs with the scripted model and the extra models "claude-haiku-5-5" and "claude-opus-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "audit" with this skill file:
      """
      ---
      name: audit
      description: Audits the change.
      model: opus
      ---

      Audit the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                                           |
      |           | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      | Reviewed. |      |                                                                                                                     |
    When the user prompts "/skill:demo-review" and steers with "/skill:demo-audit" once the running tool has created "tool-running"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
      | 2    | faux/claude-opus-5-5  |
    Then pi's model is "faux/faux-1"

  Scenario: A model that the user picks during the run of a skill with a model stays after the run, and the session's level comes back
    Given the user's pi settings give the model "claude-opus-5-5" the thinking level "high"
    Given pi runs with a scripted model that reasons and the extra models "claude-haiku-5-5" and "claude-opus-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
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
    When the user prompts "/skill:demo-review" and switches the model to "claude-opus-5-5" once the running tool has created "tool-running"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
      | 2    | faux/claude-opus-5-5  |
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | low            |
      | 2    | high           |
    Then pi's model is "faux/claude-opus-5-5"
    Then pi's thinking level is "low"

  Scenario: A level that the user chooses during the run of a skill with a model stays after the run on the session's model
    Given pi runs with a scripted model that reasons and the extra model "claude-haiku-5-5" that lacks the thinking level "high"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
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
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
      | 2    | faux/claude-haiku-5-5 |
    Then pi's model is "faux/faux-1"
    Then pi's thinking level is "low"

  Scenario: A user who picks another model and then the skill's model during the run of the skill keeps the skill's model after the run
    Given pi runs with the scripted model and the extra models "claude-haiku-5-5" and "claude-opus-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                                           |
      |           | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      | Reviewed. |      |                                                                                                                     |
    When the user prompts "/skill:demo-review" and switches the model to "claude-opus-5-5", then to "claude-haiku-5-5", once the running tool has created "tool-running"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
      | 2    | faux/claude-haiku-5-5 |
    Then pi's model is "faux/claude-haiku-5-5"

  Scenario: A skill's model does not outlive a pi process killed during the run of the skill
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5" and saves its session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
    Given pi's process has died during the run of the prompt "/skill:demo-review", once its tool created "tool-running"
    When the user starts pi again after the crash and continues the last session on its model
    Then pi's model is "faux/faux-1"

  Scenario: A session on a model of the plugin agents is back on it after pi was killed during the run of a skill with a model
    Given pi runs with the scripted model, these extra models, and these companions, and saves its session:
      | kind      | name             |
      | model     | claude-opus-5-6  |
      | model     | claude-haiku-5-5 |
      | companion | pi-subagents     |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has switched the model to "claude-plugins/opus"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
    Given pi's process has died during the run of the prompt "/skill:demo-review", once its tool created "tool-running"
    When the user starts pi again after the crash and continues the last session on its model
    Then pi's model is "claude-plugins/opus"

  Scenario: The model comes back after the user stops the run of a skill with a model with Escape
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
    When the user prompts "/skill:demo-review" and interrupts the running tool once it has created "tool-running"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
    Then pi's model is "faux/faux-1"

  Scenario: A skill's model does not outlive a run that fails
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | error                 |
      |       | Invalid request (400) |
    When the user prompts "/skill:demo-review"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
    Then pi's model is "faux/faux-1"

  Scenario: A typed skill whose line another extension rewrites still runs its model calls on the skill's model
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and an extension that rewrites each prompt
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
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
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |

  Scenario: A typed skill with a model pi does not have runs on the session's model at its own effort and warns once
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
      model: banana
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
    Then the turn reports this warning diagnostic:
      | header | The skill /skill:demo-review runs on this session's model. |
      | line   | pi has no model named "banana".                            |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |

  Scenario: A typed skill whose model only a provider without a key offers runs on the session's model and warns that the key is missing
    Given pi runs with the scripted model and a provider "keyless" without a key that offers the model "claude-opus-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: opus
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
    Then the turn reports this warning diagnostic:
      | header | The skill /skill:demo-review runs on this session's model. |
      | line   | No provider with a key offers the model "opus".            |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |

  Scenario: A typed skill that forks with a model runs its child on that model and keeps the session's model
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      model: haiku
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
    Then pi's model is "faux/faux-1"
    Then the session holds no entry of the type "claude-run-settings"

  Scenario: A typed skill with a model that forks without pi-subagents runs in the session on that model and gives the session its model back
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      model: haiku
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the turn reports this warning diagnostic:
      | header | The skill /skill:demo-fork ran in this session, not in a child. |
      | line   | pi-subagents did not answer.                                    |
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
    Then pi's model is "faux/faux-1"

  Scenario: A typed skill that forks in the background with a model launches its child on that model
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and a stand-in for pi-subagents' launches
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      model: haiku
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    When the user prompts "/skill:demo-fork"
    Then the turn calls no model and posts one fork result message with this content:
      """
      /skill:demo-fork

      Running in the background as stand-in-run-1
      """
    Then the stand-in received one background launch on the model "faux/claude-haiku-5-5"

  @mcp
  Scenario: A typed skill that forks in the background with a model runs its real child on that model
    When the user types "/skill:demo-scan" in a real main pi session whose plugin, with a stub mcp server, holds the skill "scan" that forks to a child calling bash with "printf ok":
      """
      ---
      name: scan
      description: Scans the project.
      context: fork
      model: haiku
      ---

      Run printf ok, then reply Done.
      """
    Then the provider requests of the real fork name these models:
      | requester  | model            |
      | fork child | claude-haiku-5-5 |
      | main pi    | scripted         |

  Scenario: The model's read of a skill that forks with a model runs its child on that model and keeps the session's model
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      model: haiku
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool | arguments                                                                              |
      |                      | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md"} |
      | The notes are short. |      |                                                                                        |
      | Noted.               |      |                                                                                        |
    When the user prompts "Summarize the notes for me."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |
