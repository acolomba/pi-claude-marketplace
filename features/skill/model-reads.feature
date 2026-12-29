Feature: Skill model reads

  Protects what the model gets when it reads a bridged skill's file on its own with Pi's read tool:
  the skill's variables filled and its arguments empty, as a typed skill with no arguments has them,
  with no context command run, and what a PostToolUse hook on that read sees and changes. A local
  marketplace, a scripted model, and a hook that records each run stand in for published and real ones.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" with this skill file:
      """
      ---
      name: status
      description: Reports the status.
      arguments: [target]
      ---

      Session ${CLAUDE_SESSION_ID} at effort ${CLAUDE_EFFORT}.
      Arguments [$ARGUMENTS], target [$target], first [$0].
      Status: !`printf ran`
      """

  Scenario: A skill file the model reads has its variables filled and its arguments empty
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                                |
      |        | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md"} |
      | Noted. |      |                                                                                          |
    When the user prompts "Check the status."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                          |
      | 1    | user        | Check the status.                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | user        | Check the status.                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md"}                                                                                                                                                                                                                                                                                       |
      | 2    | tool result | read returned: ---\nname: demo-status\ndescription: Reports the status.\narguments: [target]\npi-claude-marketplace: {"names":["demo:status","status"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nSession {uuid} at effort low.\nArguments [], target [], first [$0].\nStatus: !`printf ran` |

  Scenario: A user-scope skill file the model reads shows the project directory (PG-CORE-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "where" with this skill file:
      """
      ---
      name: where
      description: Reports the project.
      ---

      project ${CLAUDE_PROJECT_DIR}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                         |
      |        | read | {"path":"{agent dir}/pi-claude-marketplace/resources/skills/demo-where/SKILL.md"} |
      | Noted. |      |                                                                                   |
    When the user prompts "Where is the project?"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                        |
      | 1    | user        | Where is the project?                                                                                                                                                                                                                                                                       |
      | 2    | user        | Where is the project?                                                                                                                                                                                                                                                                       |
      | 2    | assistant   | tool call read {"path":"{agent dir}/pi-claude-marketplace/resources/skills/demo-where/SKILL.md"}                                                                                                                                                                                            |
      | 2    | tool result | read returned: ---\nname: demo-where\ndescription: Reports the project.\npi-claude-marketplace: {"names":["demo:where","where"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{agent dir}/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nproject {project dir} |

  Scenario: A part of a skill file the model reads keeps its frontmatter and fills its body lines
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                                                     |
      |        | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md","offset":2,"limit":7} |
      | Noted. |      |                                                                                                               |
    When the user prompts "Check the status."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                               |
      | 1    | user        | Check the status.                                                                                                                                                                                                                                                                                                                                  |
      | 2    | user        | Check the status.                                                                                                                                                                                                                                                                                                                                  |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md","offset":2,"limit":7}                                                                                                                                                                                                                       |
      | 2    | tool result | read returned: name: demo-status\ndescription: Reports the status.\narguments: [target]\npi-claude-marketplace: {"names":["demo:status","status"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nSession {uuid} at effort low.\n\n{read continuation} |

  Scenario: A file the model reads that pi did not load as a skill stays as it is
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                   |
      |        | read | {"path":"{home}/marketplaces/fixtures/plugins/demo/skills/status/SKILL.md"} |
      | Noted. |      |                                                                             |
    When the user prompts "Check the status."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                   |
      | 1    | user        | Check the status.                                                                                                                                                                                                                      |
      | 2    | user        | Check the status.                                                                                                                                                                                                                      |
      | 2    | assistant   | tool call read {"path":"{home}/marketplaces/fixtures/plugins/demo/skills/status/SKILL.md"}                                                                                                                                             |
      | 2    | tool result | read returned: ---\nname: status\ndescription: Reports the status.\narguments: [target]\n---\n\nSession ${CLAUDE_SESSION_ID} at effort ${CLAUDE_EFFORT}.\nArguments [$ARGUMENTS], target [$target], first [$0].\nStatus: !`printf ran` |

  Scenario: A read hook on a skill file sees the staged text while the model gets the filled text
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher |
      | observe | PostToolUse | Read    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                                |
      |        | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md"} |
      | Noted. |      |                                                                                          |
    When the user prompts "Check the status."
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | duration ms    | tool input                                                                                    | tool response                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUse | first   | Read      | {tool use 1} | {milliseconds} | {"file_path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md"} | {"type":"text","file":{"filePath":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md","content":"---\\nname: demo-status\\ndescription: Reports the status.\\narguments: [target]\\npi-claude-marketplace: {\\"names\\":[\\"demo:status\\",\\"status\\"],\\"pluginRoot\\":\\"{home}/marketplaces/fixtures/plugins/demo\\",\\"pluginData\\":\\"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo\\"}\\n---\\n\\nSession ${CLAUDE_SESSION_ID} at effort ${CLAUDE_EFFORT}.\\nArguments [$ARGUMENTS], target [$target], first [$0].\\nStatus: !`printf ran`","startLine":1,"numLines":10,"totalLines":10}} | {project dir} |                 | observe   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                          |
      | 1    | user        | Check the status.                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | user        | Check the status.                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md"}                                                                                                                                                                                                                                                                                       |
      | 2    | tool result | read returned: ---\nname: demo-status\ndescription: Reports the status.\narguments: [target]\npi-claude-marketplace: {"names":["demo:status","status"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nSession {uuid} at effort low.\nArguments [], target [], first [$0].\nStatus: !`printf ran` |

  Scenario: A read hook's replacement of a skill file reaches the model as the hook wrote it, with no variable filled
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher | form   | output                                                                                                                                                                                                                                                                                         |
      | replace | PostToolUse | Read    | script | {"hookSpecificOutput":{"hookEventName":"PostToolUse","updatedToolOutput":{"type":"text","file":{"content":"Head 1 at effort ${CLAUDE_EFFORT}.\\nHead 2.\\nHead 3.\\nHead 4.\\nHead 5.\\nHead 6 at effort ${CLAUDE_EFFORT}.\\nTail 7 at effort ${CLAUDE_EFFORT}, arguments [$ARGUMENTS]."}}}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                                |
      |        | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md"} |
      | Noted. |      |                                                                                          |
    When the user prompts "Check the status."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                  |
      | 1    | user        | Check the status.                                                                                                                                                                     |
      | 2    | user        | Check the status.                                                                                                                                                                     |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md"}                                                                               |
      | 2    | tool result | read returned: Head 1 at effort ${CLAUDE_EFFORT}.\nHead 2.\nHead 3.\nHead 4.\nHead 5.\nHead 6 at effort ${CLAUDE_EFFORT}.\nTail 7 at effort ${CLAUDE_EFFORT}, arguments [$ARGUMENTS]. |

  Scenario: A skill that the user may not type is refused when typed and still filled when the model reads it
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: false
      ---

      Session ${CLAUDE_SESSION_ID}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                               |
      |        | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-quiet/SKILL.md"} |
      | Noted. |      |                                                                                         |
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """
    When the user prompts "Use the quiet skill."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                   |
      | 1    | user        | /skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.                                                                                                                                                                          |
      | 1    | user        | Use the quiet skill.                                                                                                                                                                                                                                                                                                   |
      | 2    | user        | /skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.                                                                                                                                                                          |
      | 2    | user        | Use the quiet skill.                                                                                                                                                                                                                                                                                                   |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-quiet/SKILL.md"}                                                                                                                                                                                                                 |
      | 2    | tool result | read returned: ---\nname: demo-quiet\ndescription: Works in the background.\nuser-invocable: false\npi-claude-marketplace: {"names":["demo:quiet","quiet"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nSession {uuid}. |

  Scenario: A skill that neither the user nor the model may start is refused when typed, and a model that reads its file gets the file as written and starts nothing
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: false
      disable-model-invocation: true
      disallowed-tools: Write
      ---

      Session ${CLAUDE_SESSION_ID}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool  | arguments                                                                               |
      |        | read  | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-quiet/SKILL.md"} |
      |        | write | {"path":"notes.txt","content":"changed"}                                                |
      | Noted. |       |                                                                                         |
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """
    When the user prompts "Use the quiet skill."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                          |
      | 1    | user        | /skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.                                                                                                                                                                                                                                                 |
      | 1    | user        | Use the quiet skill.                                                                                                                                                                                                                                                                                                                                                                          |
      | 2    | user        | /skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.                                                                                                                                                                                                                                                 |
      | 2    | user        | Use the quiet skill.                                                                                                                                                                                                                                                                                                                                                                          |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-quiet/SKILL.md"}                                                                                                                                                                                                                                                                                        |
      | 2    | tool result | read returned: ---\nname: demo-quiet\ndescription: Works in the background.\nuser-invocable: false\ndisable-model-invocation: true\ndisallowed-tools: Write\npi-claude-marketplace: {"names":["demo:quiet","quiet"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nSession ${CLAUDE_SESSION_ID}. |
      | 3    | user        | /skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.                                                                                                                                                                                                                                                 |
      | 3    | user        | Use the quiet skill.                                                                                                                                                                                                                                                                                                                                                                          |
      | 3    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-quiet/SKILL.md"}                                                                                                                                                                                                                                                                                        |
      | 3    | tool result | read returned: ---\nname: demo-quiet\ndescription: Works in the background.\nuser-invocable: false\ndisable-model-invocation: true\ndisallowed-tools: Write\npi-claude-marketplace: {"names":["demo:quiet","quiet"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nSession ${CLAUDE_SESSION_ID}. |
      | 3    | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                                                                                                                                                      |
      | 3    | tool result | write returned: Successfully wrote to notes.txt                                                                                                                                                                                                                                                                                                                                               |

  Scenario: A skill that the model reads shows a saved value letter for letter, runs no command in it, and hides a sensitive option (D-PO2-01, D-PO2-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true, "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the options.
      ---

      Note: ${user_config.note}
      Token: ${user_config.token}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                                 |
      |        | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"} |
      | Noted. |      |                                                                                           |
    When the user prompts "Report the options."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                                              |
      | 1    | user        | Report the options.                                                                                                                                                                                                                                                                                                                                                                                               |
      | 2    | user        | Report the options.                                                                                                                                                                                                                                                                                                                                                                                               |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"}                                                                                                                                                                                                                                                                                                          |
      | 2    | tool result | read returned: ---\nname: demo-options\ndescription: Reports the options.\npi-claude-marketplace: {"names":["demo:options","options"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nNote: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`\nToken: [sensitive option 'token' not available in skill content] |
    Then the project has no file "option-ran"

  Scenario: The model reads the reason why a skill does not start, and none of its settings or hooks apply (D-PO2-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the count.
      disallowed-tools: Write
      hooks:
        PreToolUse:
          - matcher: Bash
            hooks:
              - type: command
                command: "true"
      ---

      Report the count.
      Count: ${user_config.count}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 9 } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the scripted model plays these steps:
      | reply  | tool  | arguments                                                                                           |
      |        | read  | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"}           |
      |        | read  | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md","limit":3} |
      |        | write | {"path":"notes.txt","content":"changed"}                                                            |
      | Noted. |       |                                                                                                     |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid options | project | count: It takes a number between 1 and 5., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user prompts "Report the count."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                              |
      | 1    | user        | Report the count.                                                                                                                                                                                 |
      | 2    | user        | Report the count.                                                                                                                                                                                 |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"}                                                                                          |
      | 2    | tool result | read failed: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | 3    | user        | Report the count.                                                                                                                                                                                 |
      | 3    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"}                                                                                          |
      | 3    | tool result | read failed: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | 3    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md","limit":3}                                                                                |
      | 3    | tool result | read failed: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | 4    | user        | Report the count.                                                                                                                                                                                 |
      | 4    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"}                                                                                          |
      | 4    | tool result | read failed: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | 4    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md","limit":3}                                                                                |
      | 4    | tool result | read failed: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | 4    | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                          |
      | 4    | tool result | write returned: Successfully wrote to notes.txt                                                                                                                                                   |
    Then the session holds no entry of the type "claude-skill-hooks"

  Scenario: A skill that the model reads shows its saved value and keeps its tool limit when a read hook adds feedback (D-PO2-01, D-CF5-11)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "A note.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the note.
      disallowed-tools: Write
      ---

      Note: ${user_config.note}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event       | matcher | form   | output                                         |
      | post | PostToolUse | Read    | script | {"decision":"block","reason":"check the note"} |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "blue" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool  | arguments                                                                                 |
      |        | read  | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"} |
      |        | write | {"path":"notes.txt","content":"changed"}                                                  |
      | Noted. |       |                                                                                           |
    When the user prompts "Report the note."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                         |
      | user        | Report the note.                                                                                                                                                                                                                                                                                                                                                                                                             |
      | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"}                                                                                                                                                                                                                                                                                                                     |
      | tool result | read returned: ---\nname: demo-options\ndescription: Reports the note.\ndisallowed-tools: Write\npi-claude-marketplace: {"names":["demo:options","options"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/demo","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"}\n---\n\nNote: blue\nPostToolUse:Read hook blocking error from command: "${CLAUDE_PLUGIN_ROOT}/hooks/post.sh": check the note |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                                                                                                                                                                                     |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                                                                                                                                                                                                                                                                                       |

  Scenario: A skill that the model reads gives the refusal in place of its text (D-PO3-04)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the token.
      ---

      Token: ${user_config.token}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                                 |
      |        | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"} |
      | Noted. |      |                                                                                           |
    When the user prompts "Report the token."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                          |
      | 1    | user        | Report the token.                                                                                                                             |
      | 2    | user        | Report the token.                                                                                                                             |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"}                                      |
      | 2    | tool result | read failed: Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
