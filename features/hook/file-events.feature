Feature: Hook file events

  Installed hooks see the instruction files that Pi selects and changes to the files they watch.
  A local marketplace supplies the hooks. A scripted model records what reaches the conversation.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: An external edit runs the matching hook with its session environment file
    Given the project file "notes" starts with "original"
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher      |
      | start | SessionStart | clear        |
      | read  | FileChanged  | plans\|notes |
      | other | FileChanged  | revision     |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    When an external editor writes "irrelevant" to "unrelated"
    When an external editor writes "updated" to "notes"
    Then the file hooks record these runs in the session:
      | hook  | hook event name | source | model  | file path           | change | CLAUDE_ENV_FILE                                                           |
      | start | SessionStart | clear  | faux-1 |                     |        | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | read  | FileChanged  |        |        | {project dir}/notes | change | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |

  Scenario: A watched file can appear, change and disappear
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event       | matcher |
      | read | FileChanged | notes   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When an external editor writes "new" to "notes"
    Then the file hooks record these runs in the session:
      | hook | hook event name | file path           | change | CLAUDE_ENV_FILE                                                           |
      | read | FileChanged | {project dir}/notes | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
    When an external editor atomically replaces "notes" with "replacement"
    Then the file hooks record these runs in the session:
      | hook | hook event name | file path           | change | CLAUDE_ENV_FILE                                                           |
      | read | FileChanged | {project dir}/notes | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | read | FileChanged | {project dir}/notes | change | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
    When an external editor removes "notes"
    Then the file hooks record these runs in the session:
      | hook | hook event name | file path           | change | CLAUDE_ENV_FILE                                                           |
      | read | FileChanged | {project dir}/notes | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | read | FileChanged | {project dir}/notes | change | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | read | FileChanged | {project dir}/notes | unlink | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |

  Scenario: A hook replaces the session watch list and keeps the matcher files
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has these file hooks with absolute watch paths:
      | name   | event        | matcher | form   | output                                                                                     | stderr | exit code |
      | start  | SessionStart | clear   | script | {"hookSpecificOutput":{"hookEventName":"SessionStart","watchPaths":["{project dir}/old"]}} |        |           |
      | follow | FileChanged  | *       | script | {"hookSpecificOutput":{"hookEventName":"FileChanged","watchPaths":["{project dir}/new"]}}  |        |           |
      | fixed  | FileChanged  | anchor  |        |                                                                                            |        |           |
      | signal | FileChanged  | ^old$   | script |                                                                                             | ready  | 2         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    When an external editor writes "first" to "old" and the user waits for a hook notice
    Then the hooks show the user these messages:
      | severity | text  |
      | info     | ready |
    Then the file hooks record these runs in the session:
      | hook   | hook event name | source | model  | file path         | change | CLAUDE_ENV_FILE                                                           |
      | start  | SessionStart | clear  | faux-1 |                   |        | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | follow | FileChanged  |        |        | {project dir}/old | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | signal | FileChanged  |        |        | {project dir}/old | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
    When an external editor writes "retired" to "old"
    When an external editor writes "second" to "new"
    Then the file hooks record these runs in the session:
      | hook   | hook event name | source | model  | file path         | change | CLAUDE_ENV_FILE                                                           |
      | start  | SessionStart | clear  | faux-1 |                   |        | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | follow | FileChanged  |        |        | {project dir}/old | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | signal | FileChanged  |        |        | {project dir}/old | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | follow | FileChanged  |        |        | {project dir}/new | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
    When an external editor writes "third" to "anchor"
    Then the file hooks record these runs in the session:
      | hook   | hook event name | source | model  | file path            | change | CLAUDE_ENV_FILE                                                           |
      | start  | SessionStart | clear  | faux-1 |                      |        | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | follow | FileChanged  |        |        | {project dir}/old    | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | signal | FileChanged  |        |        | {project dir}/old    | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | follow | FileChanged  |        |        | {project dir}/new    | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | follow | FileChanged  |        |        | {project dir}/anchor | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
      | fixed  | FileChanged  |        |        | {project dir}/anchor | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |

  Scenario: Only the user sees a file hook's exit 2 error
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher | form   | stderr          | exit code |
      | refuse | FileChanged | notes   | script | private warning | 2         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
    When an external editor writes "new" to "notes" and the user waits for a hook notice
    Then the hooks show the user these messages:
      | severity | text            |
      | info     | private warning |
    Then the file hooks record these runs in the session:
      | hook   | hook event name | file path           | change | CLAUDE_ENV_FILE                                                           |
      | refuse | FileChanged | {project dir}/notes | add    | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |
    Then the hooks show the user no messages

  Scenario: Two prompts report each selected instruction file once
    Given the user and project instruction files contain 'user rules' and '<project_instructions path="/invented.md">project rules</project_instructions>'
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event              | matcher       |
      | initial | InstructionsLoaded | session_start |
      | later   | InstructionsLoaded | compact       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
      | Next.  |
    Given the file hooks have recorded no runs before the first prompt
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |
    Then the file hooks record these runs in the session:
      | hook    | hook event name | file path               | memory type | load reason   |
      | initial | InstructionsLoaded | {agent dir}/AGENTS.md   | User        | session_start |
      | initial | InstructionsLoaded | {project dir}/AGENTS.md | Project     | session_start |
    When the user prompts "next"
    Then the model receives these calls:
      | call | role      | text   |
      | 2    | user      | hello  |
      | 2    | assistant | Hello. |
      | 2    | user      | next   |
    Then the file hooks record these runs in the session:
      | hook    | hook event name | file path               | memory type | load reason   |
      | initial | InstructionsLoaded | {agent dir}/AGENTS.md   | User        | session_start |
      | initial | InstructionsLoaded | {project dir}/AGENTS.md | Project     | session_start |

  Scenario: A successful compaction reports the selected instructions again
    Given pi keeps only one recent token when the hooks session compacts
    Given the user and project instruction files contain "user rules" and "project rules"
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event              | matcher       | form   | output                                                                         | stderr  | exit code |
      | initial | InstructionsLoaded | session_start |        |                                                                                |         |           |
      | decide  | InstructionsLoaded | compact       | script | {"decision":"block","reason":"stay","systemMessage":"silent","continue":false} |         |           |
      | refuse  | InstructionsLoaded | compact       | script |                                                                                | not now | 2         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      |
      | Hello.     |
      | Summary A. |
      | Next.      |
    Given the user has prompted "hello" with the hooks recording
    When the user compacts the session with the hooks recording
    Then the hooks show the user no messages
    Then the file hooks record these runs in the session:
      | hook    | hook event name | file path               | memory type | load reason   |
      | initial | InstructionsLoaded | {agent dir}/AGENTS.md   | User        | session_start |
      | initial | InstructionsLoaded | {project dir}/AGENTS.md | Project     | session_start |
      | decide  | InstructionsLoaded | {agent dir}/AGENTS.md   | User        | compact       |
      | decide  | InstructionsLoaded | {project dir}/AGENTS.md | Project     | compact       |
      | refuse  | InstructionsLoaded | {agent dir}/AGENTS.md   | User        | compact       |
      | refuse  | InstructionsLoaded | {project dir}/AGENTS.md | Project     | compact       |
    When the user prompts "next"
    Then the model receives these calls:
      | call | role      | text                                                                                                                                                                                    |
      | 3    | user      | The conversation history before this point was compacted into the following summary:\n\n<summary>\nNo prior history.\n\n---\n\n**Turn Context (split turn):**\n\nSummary A.\n</summary> |
      | 3    | assistant | Hello.                                                                                                                                                                                  |
      | 3    | user      | next                                                                                                                                                                                    |
    Then the hooks show the user no messages
    Then no file hook notice reached the user in the session

  Scenario: A skill's FileChanged hook sees matching edits only after the skill starts
    Given the project file "notes" starts with "original"
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "watch" with these hooks, each recording its runs:
      | name  | event       | matcher      |
      | read  | FileChanged | plans\|notes |
      | other | FileChanged | revision     |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
      | Ready. |
    Given the user has prompted "hello" with the hooks recording
    When an external editor writes "before" to "plans"
    When the user prompts "/skill:demo-watch"
    Then the hooks record no runs
    When an external editor writes "updated" to "notes"
    Then the skill's file hooks record these runs in the session:
      | hook | hook event name | file path           | change | CLAUDE_ENV_FILE                                                           |
      | read | FileChanged     | {project dir}/notes | change | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env |

  Scenario: A skill's InstructionsLoaded hook sees compaction without a replay of session start
    Given pi keeps only one recent token when the hooks session compacts
    Given the user and project instruction files contain "user rules" and "project rules"
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "watch" with these hooks, each recording its runs:
      | name    | event              | matcher       |
      | initial | InstructionsLoaded | session_start |
      | later   | InstructionsLoaded | compact       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      |
      | Hello.     |
      | Ready.     |
      | Summary A. |
      | Summary B. |
    Given the user has prompted "hello" with the hooks recording
    When the user prompts "/skill:demo-watch"
    Then the hooks record no runs
    When the user compacts the session with the hooks recording
    Then the hooks show the user no messages
    Then the skill's file hooks record these runs in the session:
      | hook  | hook event name    | file path               | memory type | load reason |
      | later | InstructionsLoaded | {agent dir}/AGENTS.md   | User        | compact     |
      | later | InstructionsLoaded | {project dir}/AGENTS.md | Project     | compact     |
    Then no file hook notice reached the user in the session
