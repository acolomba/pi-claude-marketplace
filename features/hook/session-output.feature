Feature: Hook session output

  An installed hook can supply the first prompt, add skills, or guide a compaction.
  A scripted model records each prompt. A local marketplace supplies the plugin.

  Scenario: A headless session starts with the hook's message before the user's prompt
    Given pi runs with the scripted model and saves its session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher | form   | output                                                                                   |
      | greet | SessionStart | startup | script | {"hookSpecificOutput":{"hookEventName":"SessionStart","initialUserMessage":"Read notes"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started pi again in a new session
    Given the scripted model plays these steps:
      | reply        |
      | Notes ready. |
      | All done.    |
    When the user prompts "Run checks" after the session hook supplies a first prompt
    Then the model receives these calls:
      | call | role      | text         |
      | 1    | user      | Read notes   |
      | 2    | user      | Read notes   |
      | 2    | assistant | Notes ready. |
      | 2    | user      | Run checks   |

  Scenario: A session hook adds a skill and a prompt before the first model call
    Given pi runs with the scripted model and saves its session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {"hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"sh ${CLAUDE_PLUGIN_ROOT}/add.sh"}]}]}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "add.sh" with this text:
      """
      mkdir -p .pi/skills/notes .pi/prompts
      printf '%s\n' '---' 'name: notes' 'description: Reads notes.' '---' 'Read notes.' > .pi/skills/notes/SKILL.md
      printf '%s' 'Describe notes.' > .pi/prompts/about.md
      echo '{"hookSpecificOutput":{"hookEventName":"SessionStart","reloadSkills":true}}'
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started pi again in a new session
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "/about"
    Then the model receives these calls:
      | call | role | text            |
      | 1    | user | Describe notes. |
    Then the model call 1 lists these skills in its system prompt:
      | name       | description            | location                                                                     |
      | demo-skill | A skill of demo 1.0.0. | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |
      | notes      | Reads notes.           | {project dir}/.pi/skills/notes/SKILL.md                                      |

  Scenario: A compaction follows both the user's instructions and each hook's text
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher | form   | output         |
      | branch | PreCompact | manual  | script | Retain branch. |
      | tags   | PreCompact | manual  | script | Keep tags.     |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      |
      | Hello.     |
      | Summary A. |
    Given the user has prompted "hello" with the hooks recording
    When the user compacts the session with the instructions "Keep names." and the hooks recording
    Then the model receives these compaction instructions:
      """
      Keep names.
      Retain branch.
      Keep tags.
      """

  Rule: Print mode accepts the session hook's first message and the terminal ignores it

    Background:
      Given pi runs with the scripted model
      Given the marketplace "fixtures" is published as a dir source
      Given the marketplace "fixtures" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
        | name  | event        | matcher | form   | output                                                                                   |
        | greet | SessionStart | startup | script | {"hookSpecificOutput":{"hookEventName":"SessionStart","initialUserMessage":"Read notes"}} |
      Given the marketplace "fixtures" is added to the project scope
      Given the user has run "/claude:plugin install demo@fixtures --scope project"

    Scenario: Print mode answers the session hook when the user supplies no prompt
      Given the scripted model plays these steps:
        | reply        |
        | Notes ready. |
      When the user starts pi in print mode without a prompt
      Then pi's print mode exits with code 0 and prints the reply "Notes ready."
      Then the model receives these calls:
        | call | role | text       |
        | 1    | user | Read notes |

    Scenario: Print mode answers the user's prompt after the session hook's message
      Given the scripted model plays these steps:
        | reply        |
        | Notes ready. |
        | All done.    |
      When the user starts pi in print mode with the prompt "Run checks"
      Then pi's print mode exits with code 0 and prints the reply "All done."
      Then the model receives these calls:
        | call | role      | text         |
        | 1    | user      | Read notes   |
        | 2    | user      | Read notes   |
        | 2    | assistant | Notes ready. |
        | 2    | user      | Run checks   |

    Scenario: The terminal sends only the prompt the user types
      Given the scripted model plays these steps:
        | reply     |
        | All done. |
      When the user opens pi in the terminal and prompts "Run checks"
      Then the model receives these calls:
        | call | role | text       |
        | 1    | user | Run checks |
