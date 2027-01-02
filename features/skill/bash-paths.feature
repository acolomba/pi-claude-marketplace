Feature: Skill Bash paths

  A skill can limit which files a Bash command reads or changes.
  A scripted model runs commands on project files and a local hook records the calls.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards private files.
      disallowed-tools: Read(/private/**), Edit(/drafts/**)
      ---

      Leave private files alone.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | form   | if                   | output                                                                                                       |
      | before  | PreToolUse | Bash    | script |                      |                                                                                                              |
      | rewrite | PreToolUse | Bash    | script | Bash(printf rewrite) | {"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"command":"printf changed >alias/new"}}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi

  Scenario: A skill refuses a literal Bash file read before hooks run
    Given the project holds the file "private/key file" with the text "secret" for a tool hook
    Given the project holds the file "open.txt" with the text "open" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool | arguments                                     |
      |       | bash | {"command":"cat open.txt 'private/key file'"} |
      |       | bash | {"command":"head -n 1 -- 'private/key file'"} |
      |       | bash | {"command":"tail -c 2 'private/key file'"}    |
      |       | bash | {"command":"printf 'private/key file'"}       |
      |       | bash | {"command":"cat open.txt"}                    |
      | Done. |      |                                               |
    When the user prompts "/skill:demo-guard"
    Then the model call 6 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave private files alone.\n</skill> |
      | assistant   | tool call bash {"command":"cat open.txt 'private/key file'"}                                                                                                                                                                                               |
      | tool result | bash failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"head -n 1 -- 'private/key file'"}                                                                                                                                                                                               |
      | tool result | bash failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"tail -c 2 'private/key file'"}                                                                                                                                                                                                  |
      | tool result | bash failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"printf 'private/key file'"}                                                                                                                                                                                                     |
      | tool result | bash returned: private/key file                                                                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"cat open.txt"}                                                                                                                                                                                                                  |
      | tool result | bash returned: open                                                                                                                                                                                                                                        |
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                              | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"printf 'private/key file'"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 2} | {"command":"cat open.txt"}              | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A skill protects literal Bash redirections and tee destinations
    Given the project holds the file "private/key file" with the text "secret" for a tool hook
    Given the project holds the file "drafts/old" with the text "original" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool | arguments                                              |
      |       | bash | {"command":"cat <'private/key file'"}                  |
      |       | bash | {"command":"printf changed > drafts/old"}              |
      |       | bash | {"command":"printf changed >>drafts/old"}              |
      |       | bash | {"command":"printf changed 2> drafts/log"}             |
      |       | bash | {"command":"printf changed \| tee -a copy drafts/old"} |
      | Done. |      |                                                        |
    When the user prompts "/skill:demo-guard"
    Then the model call 6 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave private files alone.\n</skill> |
      | assistant   | tool call bash {"command":"cat <'private/key file'"}                                                                                                                                                                                                       |
      | tool result | bash failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"printf changed > drafts/old"}                                                                                                                                                                                                   |
      | tool result | bash failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"printf changed >>drafts/old"}                                                                                                                                                                                                   |
      | tool result | bash failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"printf changed 2> drafts/log"}                                                                                                                                                                                                  |
      | tool result | bash failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
      | assistant   | tool call bash {"command":"printf changed \| tee -a copy drafts/old"}                                                                                                                                                                                      |
      | tool result | bash failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
    Then the hooks record no runs
    Then the project file "drafts/old" has the text "original" after a tool hook
    Then the project has no file "drafts/log"
    Then the project has no file "copy"

  Scenario: A hook rewrites Bash to write through a denied link
    Given the project holds the file "drafts/old" with the text "original" for a tool hook
    Given the project link "alias" points to "drafts"
    Given the scripted model plays these steps:
      | reply | tool | arguments                    |
      |       | bash | {"command":"printf rewrite"} |
      | Done. |      |                              |
    When the user prompts "/skill:demo-guard"
    Then the last model call receives this failed tool result:
      """
      PreToolUse hook for Bash returned updatedInput that the tool refused: File is in a directory that is denied by your permission settings.
      The tool input from the model was valid; the hook's rewrite of it was not.
      """
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"printf rewrite"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"printf rewrite"} | {project dir} |                 | rewrite   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the project has no file "drafts/new"

  Scenario: A Bash parent step through a link reads the allowed file instead of its denied namesake
    Given the project holds the file "private/key" with the text "secret" for a tool hook
    Given the project holds the file "public/private/key" with the text "visible" for a tool hook
    Given the project holds the file "public/sub/file" with the text "other" for a tool hook
    Given the project link "alias" points to "public/sub"
    Given the scripted model plays these steps:
      | reply    | tool | arguments                              |
      |          | bash | {"command":"cat alias/../private/key"} |
      | Visible. |      |                                        |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave private files alone.\n</skill> |
      | assistant   | tool call bash {"command":"cat alias/../private/key"}                                                                                                                                                                                                      |
      | tool result | bash returned: visible                                                                                                                                                                                                                                     |
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                             | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"cat alias/../private/key"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
