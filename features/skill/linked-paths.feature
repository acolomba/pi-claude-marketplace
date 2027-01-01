Feature: Skill linked paths

  A skill can forbid access to a file through a symbolic link.
  The scripted model asks Pi to open real links in the project.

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
      disallowed-tools: Read(/private/**)
      ---

      Leave private files alone.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name     | event      | matcher | form   | if                   | output                                                                                         |
      | before   | PreToolUse | Read    | script |                      |                                                                                                |
      | target   | PreToolUse | Read    | script | Read(./open.txt)     |                                                                                                |
      | redirect | PreToolUse | Read    | script | Read(./redirect.txt) | {"hookSpecificOutput":{"hookEventName":"PreToolUse","updatedInput":{"file_path":"alias.txt"}}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "private/key.txt" with the text "secret" for a tool hook
    Given the project link "alias.txt" points to "private/key.txt"

  Scenario: A skill refuses a link to a denied file before tool hooks run
    Given the project holds the file "open.txt" with the text "open" for a tool hook
    Given the project link "public.txt" points to "open.txt"
    Given the scripted model plays these steps:
      | reply | tool | arguments             |
      |       | read | {"path":"alias.txt"}  |
      |       | read | {"path":"public.txt"} |
      | Read. |      |                       |
    When the user prompts "/skill:demo-guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nLeave private files alone.\n</skill> |
      | assistant   | tool call read {"path":"alias.txt"}                                                                                                                                                                                                                        |
      | tool result | read failed: File is in a directory that is denied by your permission settings.                                                                                                                                                                            |
      | assistant   | tool call read {"path":"public.txt"}                                                                                                                                                                                                                       |
      | tool result | read returned: open                                                                                                                                                                                                                                        |
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                               | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Read      | {tool use 1} | {"file_path":"{project dir}/public.txt"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A skill refuses a new file under a linked parent
    Given the project link "drafts" points to "private"
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                     |
      |       | write | {"path":"drafts/new.txt","content":"changed"} |
      | Done. |       |                                               |
    When the user prompts "/skill:demo-guard"
    Then the last model call receives this failed tool result:
      """
      File is covered by a Read deny rule in your permission settings and cannot be written.
      """
    Then the project has no file "private/new.txt"

  Scenario: A hook redirects a read through a link to a denied file
    Given the project holds the file "redirect.txt" with the text "open" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool | arguments               |
      |       | read | {"path":"redirect.txt"} |
      | Read. |      |                         |
    When the user prompts "/skill:demo-guard"
    Then the last model call receives this failed tool result:
      """
      PreToolUse hook for Read returned updatedInput that the tool refused: File is in a directory that is denied by your permission settings.
      The tool input from the model was valid; the hook's rewrite of it was not.
      """
