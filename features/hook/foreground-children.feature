Feature: Hook foreground children

  pi-subagents runs a subagent that the main session waits for inside Pi's own
  process. The hooks of the user's plugins run there for the subagent's own
  calls, and their input names the subagent. The installed pi-subagents runs
  each subagent, and a scripted model stands in for a real one.

  Scenario Outline: A PreToolUse hook blocks a call of the waiting subagent <agent>
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | form   | output                                                                                                                      |
      | guard | PreToolUse | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no new files"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has the agent "my-helper" of their own with this file:
      """
      ---
      name: my-helper
      description: Helps with small tasks.
      ---

      Do the task and answer in one line.
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                   |
      |                      | subagent | {"agent":"<agent>","task":"Write the notes.","async":false} |
      |                      | bash     | {"command":"echo changed > out.txt"}                        |
      | The hook refused it. |          |                                                             |
      | Nothing was written. |          |                                                             |
    When the user prompts "Have the notes written."
    Then the hooks record these runs:
      | event      | session | agent type | agent id | tool name | tool use id  | tool input                           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | <agent>    | second   | Bash      | {tool use 1} | {"command":"echo changed > out.txt"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the project has no file "out.txt"
    Then the model call 3 receives these messages:
      | role        | text                                                  |
      | user        | task Write the notes.                                 |
      | assistant   | tool call bash {"command":"echo changed > out.txt"}   |
      | tool result | bash failed: PreToolUse:Bash hook error: no new files |

    Examples:
      | agent         |
      | demo:reviewer |
      | delegate      |
      | my-helper     |

  Scenario: A PreToolUse hook rewrites the command of a waiting subagent
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | form   | output                                                                                                                         |
      | rewrite | PreToolUse | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"command":"echo from-hook"}}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                         |
      |                      | subagent | {"agent":"demo:reviewer","task":"Write the notes.","async":false} |
      |                      | bash     | {"command":"echo changed > out.txt"}                              |
      | The hook changed it. |          |                                                                   |
      | Nothing was written. |          |                                                                   |
    When the user prompts "Have the notes written."
    Then the model call 3 receives these messages:
      | role        | text                                                |
      | user        | task Write the notes.                               |
      | assistant   | tool call bash {"command":"echo changed > out.txt"} |
      | tool result | bash returned: from-hook\n                          |
    Then the project has no file "out.txt"

  Scenario: The feedback of PostToolUse and PostToolUseFailure hooks reaches a waiting subagent
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event              | matcher | form   | output                                                                                                |
      | passed | PostToolUse        | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":"The command passed."}}      |
      | failed | PostToolUseFailure | Read    | script | {"hookSpecificOutput":{"hookEventName":"PostToolUseFailure","additionalContext":"The file is gone."}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                          |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the notes.","async":false} |
      |                             | bash     | {"command":"echo from-model"}                                      |
      |                             | read     | {"path":"missing.txt"}                                             |
      | The notes have no problems. |          |                                                                    |
      | The reviewer has ended.     |          |                                                                    |
    When the user prompts "Have the notes reviewed."
    Then the model call 3 receives these messages:
      | role        | text                                                          |
      | user        | task Review the notes.                                        |
      | assistant   | tool call bash {"command":"echo from-model"}                  |
      | tool result | bash returned: from-model\n                                   |
      | user        | PostToolUse:Bash hook additional context: The command passed. |
    Then the model call 4 receives these messages:
      | role        | text                                                                               |
      | user        | task Review the notes.                                                             |
      | assistant   | tool call bash {"command":"echo from-model"}                                       |
      | tool result | bash returned: from-model\n                                                        |
      | user        | PostToolUse:Bash hook additional context: The command passed.                      |
      | assistant   | tool call read {"path":"missing.txt"}                                              |
      | tool result | read failed: ENOENT: no such file or directory, access '{project dir}/missing.txt' |
      | user        | PostToolUseFailure:Read hook additional context: The file is gone.                 |

  Scenario: A PreToolUse hook blocks a call of a workflow child in pi's own process
    Given pi-subagents runs the children of a foreground workflow in pi's own process
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | form   | output                                                                                                                      |
      | guard | PreToolUse | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no new files"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool              | arguments                                                                                                      |
      |                      | subagent_workflow | {"script":"return await runs.run('notes', {agent: 'demo:reviewer', task: 'Write the notes.'});","async":false} |
      |                      | bash              | {"command":"echo changed > out.txt"}                                                                           |
      | The hook refused it. |                   |                                                                                                                |
      | Nothing was written. |                   |                                                                                                                |
    When the user prompts "Have the notes written."
    Then the hooks record these runs:
      | event      | session | agent type    | agent id | tool name | tool use id  | tool input                           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | demo:reviewer | second   | Bash      | {tool use 1} | {"command":"echo changed > out.txt"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the project has no file "out.txt"
    Then the model call 3 receives these messages:
      | role        | text                                                  |
      | user        | task Write the notes.                                 |
      | assistant   | tool call bash {"command":"echo changed > out.txt"}   |
      | tool result | bash failed: PreToolUse:Bash hook error: no new files |

  Scenario: A subagent under a ceiling that denies extensions still starts, and the main session runs its start and stop hooks
    Given pi runs with the scripted model and pi-subagents, and another extension denies extensions to its subagents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event         | matcher | form   | output                                                |
      | start  | SubagentStart |         |        |                                                       |
      | before | PreToolUse    | Bash    |        |                                                       |
      | after  | PostToolUse   | Bash    |        |                                                       |
      | parent | Stop          |         |        |                                                       |
      | stop   | SubagentStop  |         | script | {"decision":"block","reason":"Check the references."} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                          |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the notes.","async":false} |
      |                             | bash     | {"command":"echo from-model"}                                      |
      | The notes have no problems. |          |                                                                    |
      | The reviewer has ended.     |          |                                                                    |
    When the user prompts "Have the notes reviewed."
    Then the hooks record these runs:
      | event         | session | agent type    | agent id | background tasks | session crons | stop hook active | last assistant message      | cwd           | transcript path | agent transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SubagentStart | first   | demo:reviewer | second   |                  |               |                  |                             | {project dir} |                 |                       | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStop  | first   | demo:reviewer | second   | []               | []            | false            | The notes have no problems. | {project dir} |                 | {child session file}  | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | Stop          | first   |               |          | []               | []            | false            | The reviewer has ended.     | {project dir} |                 |                       | parent    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                                                                             |
      | warning  | SubagentStop:demo:reviewer hook could not block because the subagent had already finished\nCheck the references. |
    Then the model call 4 receives these messages:
      | role        | text                                                                                  |
      | user        | Have the notes reviewed.                                                              |
      | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the notes.","async":false} |
      | tool result | subagent returned: The notes have no problems.                                        |

  Scenario: Under a ceiling that denies extensions, the main session runs the start and stop hooks of each workflow child before the next child launches
    Given pi runs with the scripted model and pi-subagents, and another extension denies extensions to its subagents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event         | matcher |
      | launch | PreToolUse    | Agent   |
      | start  | SubagentStart |         |
      | stop   | SubagentStop  |         |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool              | arguments                                                                                                                                                                                                                 |
      |                             | subagent_workflow | {"script":"await runs.run('notes', {agent: 'demo:reviewer', task: 'Review the notes.', async: false}); return await runs.run('index', {agent: 'demo:reviewer', task: 'Review the index.', async: false});","async":false} |
      | The notes have no problems. |                   |                                                                                                                                                                                                                           |
      | The index has no problems.  |                   |                                                                                                                                                                                                                           |
      | Both reviews have ended.    |                   |                                                                                                                                                                                                                           |
    When the user prompts "Have the notes and the index reviewed."
    Then the hooks record these runs:
      | event         | session | agent type    | agent id | tool name | tool use id  | tool input                                                                               | stop hook active | last assistant message      | cwd           | transcript path | agent transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse    | first   |               |          | Agent     | {tool use 1} | {"prompt":"Review the notes.","subagent_type":"demo:reviewer","run_in_background":false} |                  |                             | {project dir} |                 |                       | launch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStart | first   | demo:reviewer | second   |           |              |                                                                                          |                  |                             | {project dir} |                 |                       | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStop  | first   | demo:reviewer | second   |           |              |                                                                                          | false            | The notes have no problems. | {project dir} |                 | {child session file}  | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse    | first   |               |          | Agent     | {tool use 2} | {"prompt":"Review the index.","subagent_type":"demo:reviewer","run_in_background":false} |                  |                             | {project dir} |                 |                       | launch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStart | first   | demo:reviewer | third    |           |              |                                                                                          |                  |                             | {project dir} |                 |                       | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStop  | first   | demo:reviewer | third    |           |              |                                                                                          | false            | The index has no problems.  | {project dir} |                 | {child session file}  | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A waiting subagent in an untrusted project runs the user's hooks and none of the project's
    Given the project holds a pi settings file
    Given pi runs with the scripted model and these companions in an untrusted project:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | local | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | users | PreToolUse | Bash    |
    Given the published plugin "local" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name     | event      | matcher |
      | projects | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install local@fixtures --scope project"
    Given the user has started a new pi session
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                          |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the notes.","async":false} |
      |                             | bash     | {"command":"echo from-model"}                                      |
      | The notes have no problems. |          |                                                                    |
      | The reviewer has ended.     |          |                                                                    |
    When the user prompts "Have the notes reviewed."
    Then the hooks record these runs:
      | event      | session | agent type    | agent id | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | demo:reviewer | second   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | users     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A waiting subagent leaves the main session's background hook running
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher | form   | async | waits | output                                   |
      | note   | PreToolUse | Bash    | script | true  | true  | {"systemMessage":"The notes are ready."} |
      | before | PreToolUse | Read    |        |       |       |                                          |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                          |
      |                             | bash     | {"command":"echo from-model"}                                      |
      | Printed.                    |          |                                                                    |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the notes.","async":false} |
      | The notes have no problems. |          |                                                                    |
      | The reviewer has ended.     |          |                                                                    |
      |                             | read     | {"path":"notes.txt"}                                               |
      | Done.                       |          |                                                                    |
    Given the user has prompted "Print a line." and the hook "note" goes on in the background
    When the user prompts "Have the notes reviewed."
    Then the model call 4 receives these messages:
      | role | text                   |
      | user | task Review the notes. |
    When the user releases the hook "note" and pi handles its exit
    Then the hook processes record these lifecycle events:
      | hook | phase | exit code |
      | note | end   | 0         |
    When the user prompts "Read the notes."
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                              | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Read      | {tool use 1} | {"file_path":"{project dir}/notes.txt"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Interrupting pi while a waiting subagent's start hook runs ends the hook, and the subagent calls no model
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event         | matcher | form   | waits |
      | start | SubagentStart |         | script | true  |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                                          |
      |       | subagent | {"agent":"demo:reviewer","task":"Review the notes.","async":false} |
      | Done. |          |                                                                    |
    When the user prompts "Have the notes reviewed." and interrupts pi while the hook "start" runs, which ends the hook
    Then the model receives these calls:
      | call | role | text                     |
      | 1    | user | Have the notes reviewed. |
    When the user prompts "Go on."
    Then the model call 2 receives these messages:
      | role        | text                                                                                  |
      | user        | Have the notes reviewed.                                                              |
      | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the notes.","async":false} |
      | tool result | subagent failed: error                                                                |
      | assistant   |                                                                                       |
      | user        | Go on.                                                                                |

  Scenario: A guard still blocks a waiting subagent after another pi removed a second plugin with hooks
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | notes | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | form   | output                                                                                                                      |
      | guard | PreToolUse | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no new files"}} |
    Given the published plugin "notes" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher |
      | before | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install notes@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                         |
      |                      | subagent | {"agent":"demo:reviewer","task":"Write the notes.","async":false} |
      |                      | bash     | {"command":"echo changed > out.txt"}                              |
      | The hook refused it. |          |                                                                   |
      | Nothing was written. |          |                                                                   |
    When the user runs "/claude:plugin uninstall notes@fixtures --scope user" in pi's print mode
    Then pi's print mode exits with code 0 and prints nothing
    When the user prompts "Have the notes written."
    Then the hooks record these runs:
      | event      | session | agent type    | agent id | tool name | tool use id  | tool input                           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | demo:reviewer | second   | Bash      | {tool use 1} | {"command":"echo changed > out.txt"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user no messages
    Then the project has no file "out.txt"

  Scenario: A guard of a git-source plugin still blocks a waiting subagent after another pi updated the plugin (D-FCH-02)
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" adds this hooks/hooks.json to the plugin "ghp":
      """
      {
        "hooks": {
          "PreToolUse": [
            { "matcher": "Bash", "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/guard.mjs\"" }] }
          ]
        }
      }
      """
    Given the git repository "ghp" adds this guard.mjs to the plugin "ghp":
      """
      process.stderr.write("no new files");
      process.exitCode = 2;
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the user scope
    Given the user has run "/claude:plugin install ghp@gits --scope user"
    Given the user has reloaded pi
    Given the git repository "ghp" adds this guard.mjs to the plugin "ghp":
      """
      process.stderr.write("still no new files");
      process.exitCode = 2;
      """
    Given the git repository "ghp" adds this .claude-plugin/plugin.json to the plugin "ghp":
      """
      { "name": "ghp", "version": "2.0.0" }
      """
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                    |
      |                      | subagent | {"agent":"delegate","task":"Write the notes.","async":false} |
      |                      | bash     | {"command":"echo changed > out.txt"}                         |
      | The hook refused it. |          |                                                              |
      | Nothing was written. |          |                                                              |
    When the user runs "/claude:plugin update ghp@gits --scope user" in pi's print mode
    Then pi's print mode exits with code 0 and prints nothing
    Then the user scope holds these git clones:
      | clone  | origin                          | revision         |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 5} |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 5} |
    When the user prompts "Have the notes written."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                  |
      | user        | task Write the notes.                                                                                 |
      | assistant   | tool call bash {"command":"echo changed > out.txt"}                                                   |
      | tool result | bash failed: PreToolUse:Bash hook error: [node "${CLAUDE_PLUGIN_ROOT}/guard.mjs"]: still no new files |
    Then the project has no file "out.txt"

  Scenario: The main session says once that a waiting subagent runs without the plugin hooks because one plugin's hooks cannot be read
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | notes | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | form   | output                                                                                                                      |
      | guard | PreToolUse | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no new files"}} |
    Given the published plugin "notes" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher |
      | before | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install notes@fixtures --scope project"
    Given the user has reloaded pi
    Given the installed hooks file of the plugin "notes" in the project scope is cut short
    Given the scripted model plays these steps:
      | reply                   | tool     | arguments                                                         |
      |                         | subagent | {"agent":"demo:reviewer","task":"Write the notes.","async":false} |
      |                         | bash     | {"command":"echo changed > out.txt"}                              |
      | The notes are written.  |          |                                                                   |
      | The reviewer has ended. |          |                                                                   |
      |                         | subagent | {"agent":"demo:reviewer","task":"Read the notes.","async":false}  |
      | The notes are fine.     |          |                                                                   |
      | The reviewer has ended. |          |                                                                   |
    When the user prompts "Have the notes written."
    Then the hooks show the user these messages:
      | severity | text                                                                                                                 |
      | info     | Plugin hooks do not run in a subagent: it could not read the hooks of notes@fixtures. No hook checks its tool calls. |
    Then the hooks record no runs
    Then the project file "out.txt" has the text "changed\n" after a tool hook
    When the user prompts "Have the notes read."
    Then the hooks show the user no messages

  Scenario: A subagent whose agent lists this extension leaves the hooks of the next subagent alone
    Given pi-subagents runs the children of a foreground workflow in pi's own process, with workflow scripts disabled
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event         | matcher |
      | start  | SubagentStart |         |
      | before | PreToolUse    | Bash    |
      | after  | PostToolUse   | Bash    |
      | stop   | SubagentStop  |         |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has the agent "my-helper" of their own with this file:
      """
      ---
      name: my-helper
      description: Helps with small tasks.
      extensions: {this extension}
      ---

      Do the task and answer in one line.
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                                                                                                 |
      |                             | subagent | {"options":{"chain":[{"agent":"my-helper","task":"Name the notes."},{"agent":"demo:reviewer","task":"Review the notes."}]},"async":false} |
      | They are the release notes. |          |                                                                                                                                           |
      |                             | bash     | {"command":"echo from-model"}                                                                                                             |
      | The notes have no problems. |          |                                                                                                                                           |
      | Both have ended.            |          |                                                                                                                                           |
    When the user prompts "Have the notes named and reviewed."
    Then the hooks record these runs:
      | event         | session | agent type    | agent id | tool name | tool use id  | duration ms    | tool input                    | tool response                                                                      | stop hook active | last assistant message      | cwd           | transcript path | agent transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SubagentStart | first   | my-helper     | second   |           |              |                |                               |                                                                                    |                  |                             | {project dir} |                 |                       | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStop  | first   | my-helper     | second   |           |              |                |                               |                                                                                    | false            | They are the release notes. | {project dir} |                 | {child session file}  | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStart | first   | demo:reviewer | third    |           |              |                |                               |                                                                                    |                  |                             | {project dir} |                 |                       | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse    | first   | demo:reviewer | third    | Bash      | {tool use 1} |                | {"command":"echo from-model"} |                                                                                    |                  |                             | {project dir} |                 |                       | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse   | first   | demo:reviewer | third    | Bash      | {tool use 1} | {milliseconds} | {"command":"echo from-model"} | {"interrupted":false,"structuredContent":[{"type":"text","text":"from-model\\n"}],"stdout":"from-model\\n","stderr":""} |                  |                             | {project dir} |                 |                       | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStop  | first   | demo:reviewer | third    |           |              |                |                               |                                                                                    | false            | The notes have no problems. | {project dir} |                 | {child session file}  | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A waiting subagent's hook gets the secret that the main session holds until the next reload
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | form | arguments                |
      | guard | PreToolUse | Bash    | exec | ["${user_config.token}"] |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-value-7", which did not fail
    Given the user has reloaded pi
    Given the user has run "/claude:plugin configure demo@fixtures token=dummy-value-8", which did not fail
    Given the scripted model plays these steps:
      | reply                   | tool     | arguments                                                    |
      |                         | bash     | {"command":"echo from-main"}                                 |
      |                         | subagent | {"agent":"delegate","task":"Write the notes.","async":false} |
      |                         | bash     | {"command":"echo from-child"}                                |
      | The notes are written.  |          |                                                              |
      | The subagent has ended. |          |                                                              |
      |                         | subagent | {"agent":"delegate","task":"Write the notes.","async":false} |
      |                         | bash     | {"command":"echo from-child"}                                |
      | The notes are written.  |          |                                                              |
      | The subagent has ended. |          |                                                              |
    When the user prompts "Have the notes written."
    Then the hooks record these runs:
      | event      | session | agent type | agent id | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments           | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   |            |          | Bash      | {tool use 1} | {"command":"echo from-main"}  | {project dir} |                 | guard dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | delegate   | second   | Bash      | {tool use 2} | {"command":"echo from-child"} | {project dir} |                 | guard dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
    When the user reloads pi
    When the user prompts "Have the notes written again."
    Then the hooks record these runs:
      | event      | session | agent type | agent id | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments           | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | delegate   | second   | Bash      | {tool use 1} | {"command":"echo from-child"} | {project dir} |                 | guard dummy-value-8 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-8              | first                  | first             | 1          | 1                         | {pi pid}   |
