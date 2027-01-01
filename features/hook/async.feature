Feature: Hook async

  A plugin's async and async rewake hooks run in the background and never hold
  up their event. An async rewake hook that exits 2 wakes the model and shows
  the user its summary, and hook processes stop when Pi reloads or starts again
  after a crash. Pi stops the hook processes of an earlier load only on Linux,
  so the scenarios that state such a stop run only there. Waiting scripts stand
  in for slow hooks, the scripted model for a real one, and a local marketplace
  for a published one.

  Scenario: Background edit hooks receive every translated pair
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event       | matcher | form   | async | async rewake |
      | pre-plain  | PreToolUse  | Edit    | script | true  |              |
      | post-plain | PostToolUse | Edit    | script | true  |              |
      | post-wake  | PostToolUse | Edit    | script |       | true         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the project holds the file "document.txt" with the text "first\nmiddle\nsecond\n" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                        |
      |       | edit | {"path":"document.txt","edits":[{"oldText":"first","newText":"one"},{"oldText":"second","newText":"two"}]} |
      | Done. |      |                                                                                                                  |
    When the user prompts "edit both blocks" and 6 background hook runs finish
    Then the hooks record these runs in any order:
      | event       | session | tool name | tool use id    | duration ms    | tool input                                                                          | tool response                                                                                                                                                                                                                      | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Edit      | {tool use 1}#1 |                | {"file_path":"{project dir}/document.txt","old_string":"first","new_string":"one"}  |                                                                                                                                                                                                                                    | {project dir} |                 | pre-plain  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | Edit      | {tool use 1}#2 |                | {"file_path":"{project dir}/document.txt","old_string":"second","new_string":"two"} |                                                                                                                                                                                                                                    | {project dir} |                 | pre-plain  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Edit      | {tool use 1}#1 | {milliseconds} | {"file_path":"{project dir}/document.txt","old_string":"first","new_string":"one"}  | {"filePath":"{project dir}/document.txt","oldString":"first","newString":"one","replaceAll":false,"structuredPatch":[{"oldStart":1,"oldLines":3,"newStart":1,"newLines":3,"lines":["-first","+one"," middle","-second","+two"]}]}  | {project dir} |                 | post-plain | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Edit      | {tool use 1}#2 | {milliseconds} | {"file_path":"{project dir}/document.txt","old_string":"second","new_string":"two"} | {"filePath":"{project dir}/document.txt","oldString":"second","newString":"two","replaceAll":false,"structuredPatch":[{"oldStart":1,"oldLines":3,"newStart":1,"newLines":3,"lines":["-first","+one"," middle","-second","+two"]}]} | {project dir} |                 | post-plain | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Edit      | {tool use 1}#1 | {milliseconds} | {"file_path":"{project dir}/document.txt","old_string":"first","new_string":"one"}  | {"filePath":"{project dir}/document.txt","oldString":"first","newString":"one","replaceAll":false,"structuredPatch":[{"oldStart":1,"oldLines":3,"newStart":1,"newLines":3,"lines":["-first","+one"," middle","-second","+two"]}]}  | {project dir} |                 | post-wake  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Edit      | {tool use 1}#2 | {milliseconds} | {"file_path":"{project dir}/document.txt","old_string":"second","new_string":"two"} | {"filePath":"{project dir}/document.txt","oldString":"second","newString":"two","replaceAll":false,"structuredPatch":[{"oldStart":1,"oldLines":3,"newStart":1,"newLines":3,"lines":["-first","+one"," middle","-second","+two"]}]} | {project dir} |                 | post-wake  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hook processes record these lifecycle events in any order:
      | hook       | phase | exit code |
      | pre-plain  | start |           |
      | pre-plain  | start |           |
      | pre-plain  | end   | 0         |
      | pre-plain  | end   | 0         |
      | post-plain | start |           |
      | post-plain | start |           |
      | post-plain | end   | 0         |
      | post-plain | end   | 0         |
      | post-wake  | start |           |
      | post-wake  | start |           |
      | post-wake  | end   | 0         |
      | post-wake  | end   | 0         |
    Then the project file "document.txt" has the text "one\nmiddle\ntwo\n" after a tool hook
    Then the hooks show the user no rewake summaries
    Then the model receives these calls:
      | call | role        | text                                                                                                                     |
      | 1    | user        | edit both blocks                                                                                                         |
      | 2    | user        | edit both blocks                                                                                                         |
      | 2    | assistant   | tool call edit {"path":"document.txt","edits":[{"oldText":"first","newText":"one"},{"oldText":"second","newText":"two"}]} |
      | 2    | tool result | edit returned: Successfully replaced 2 block(s) in document.txt.                                                       |

  Scenario: An async rewake hook goes on running after the prompt that started it
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | stderr  | rewake message           | rewake summary |
      | wake | UserPromptSubmit | *       | script | true         | true  | 2         | woke up | The hook woke the model. | wake finished  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done" and the hook "wake" goes on in the background
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | wake      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hook processes record these lifecycle events:
      | hook | phase | exit code |
      | wake | start |           |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: An async rewake hook that exits 2 shows the user its summary
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | stderr  | rewake message           | rewake summary |
      | wake | UserPromptSubmit | *       | script | true         | true  | 2         | woke up | The hook woke the model. | wake finished  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Woke.  |
      | Noted. |
    Given the user has prompted "say done" and the hook "wake" goes on in the background
    When the user releases the hook "wake" with the hooks recording
    Then the hook processes record these lifecycle events:
      | hook | phase | exit code |
      | wake | end   | 2         |
    Then the hooks show the user these rewake summaries:
      | text          |
      | wake finished |
    Then the hooks record no runs
    When the user prompts "next" after the woken turn ends
    Then the model receives these calls:
      | call | role      | text                                     |
      | 3    | user      | say done                                 |
      | 3    | assistant | Done.                                    |
      | 3    | user      | The hook woke the model. woke up         |
      | 3    | assistant | Woke.                                    |
      | 3    | user      | next                                     |

  Scenario: An async rewake hook that exits 2 wakes the model with its message and its stderr
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | stderr  | rewake message           | rewake summary |
      | wake | UserPromptSubmit | *       | script | true         | true  | 2         | woke up | The hook woke the model. | wake finished  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Woke.  |
      | Noted. |
    Given the user has prompted "say done" and the hook "wake" goes on in the background
    Given the user has released the hook "wake"
    Given the model has answered the woken turn
    When the user prompts "next"
    Then the model receives these calls:
      | call | role      | text                                     |
      | 3    | user      | say done                                 |
      | 3    | assistant | Done.                                    |
      | 3    | user      | The hook woke the model. woke up         |
      | 3    | assistant | Woke.                                    |
      | 3    | user      | next                                     |

  Scenario: An async rewake hook with no message or summary wakes the model with the default texts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | output       |
      | wake | UserPromptSubmit | *       | script | true         | true  | 2         | tests failed |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
      | Woke. |
    Given the user has prompted "say done" and the hook "wake" goes on in the background
    When the user releases the hook "wake" and it wakes the model
    Then the hooks show the user these rewake summaries:
      | text               |
      | Stop hook feedback |
    Then the model receives these calls:
      | call | role      | text                                                                    |
      | 2    | user      | say done                                                                |
      | 2    | assistant | Done.                                                                   |
      | 2    | user      | Stop hook blocking error from command "UserPromptSubmit": tests failed |

  Scenario: An async rewake hook that exits with another code shows nothing and adds nothing to the model's context
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | stderr  | rewake message           | rewake summary |
      | wake | UserPromptSubmit | *       | script | true         | true  | 1         | woke up | The hook woke the model. | wake finished  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Noted. |
    Given the user has prompted "say done" and the hook "wake" goes on in the background
    When the user releases the hook "wake" and pi handles its exit
    Then the hook processes record these lifecycle events:
      | hook | phase | exit code |
      | wake | end   | 1         |
    Then the hooks show the user no rewake summaries
    When the user prompts "next" and the hook "wake" goes on in the background
    Then the model receives these calls:
      | call | role      | text     |
      | 2    | user      | say done |
      | 2    | assistant | Done.    |
      | 2    | user      | next     |

  Scenario: A plain async hook goes on running after the prompt that started it
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async | waits |
      | wake | UserPromptSubmit | *       | script | true  | true  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done" and the hook "wake" goes on in the background
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | wake      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hook processes record these lifecycle events:
      | hook | phase | exit code |
      | wake | start |           |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A plain async hook's answer reaches the model's next call and never the user
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async | waits | exit code | output |
      | note | UserPromptSubmit | *       | script | true  | true  | 2         | {"systemMessage":"remember the tests","hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"the tests live in test"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Noted. |
    Given the user has prompted "say done" and the hook "note" goes on in the background
    When the user releases the hook "note" and pi handles its exit
    Then the hooks show the user no messages
    Then the hooks show the user no rewake summaries
    When the user prompts "next" and the hook "note" goes on in the background
    Then the model receives these calls:
      | call | role      | text                   |
      | 2    | user      | say done               |
      | 2    | assistant | Done.                  |
      | 2    | user      | next                   |
      | 2    | user      | remember the tests     |
      | 2    | user      | the tests live in test |

  Scenario: An async hook keeps the system message when the context has the wrong type
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async | waits | exit code | output |
      | note | UserPromptSubmit | *       | script | true  | true  | 2         | {"systemMessage":"remember the tests","hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":7}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Noted. |
    Given the user has prompted "say done" and the hook "note" goes on in the background
    When the user releases the hook "note" and pi handles its exit
    Then the hooks show the user no messages
    Then the hooks show the user no rewake summaries
    When the user prompts "next" and the hook "note" goes on in the background
    Then the model receives these calls:
      | call | role      | text                   |
      | 2    | user      | say done               |
      | 2    | assistant | Done.                  |
      | 2    | user      | next                   |
      | 2    | user      | remember the tests     |

  Scenario: A continued session adds an async session start answer only when the conversation does not hold it
    Given pi runs with the scripted model and saves its session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher | form   | async | waits | output                                                                                  |
      | later | SessionStart |         | script | true  | true  | {"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"async-ctx"}} |
      | fresh | SessionStart | resume  | script | true  | true  | {"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"fresh-ctx"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
      | Done.  |
    Given the user has released the hook "later" and pi has handled its exit
    Given the user has prompted "first prompt"
    Given the user has started pi again and continued the last session
    Given the user has released the hook "later" and pi has handled its exit
    Given the user has released the hook "fresh" and pi has handled its exit
    When the user prompts "second prompt"
    Then the model receives these calls:
      | call | role      | text          |
      | 2    | user      | first prompt  |
      | 2    | user      | async-ctx     |
      | 2    | assistant | Hello.        |
      | 2    | user      | second prompt |
      | 2    | user      | fresh-ctx     |

  Scenario: A plain async hook runs past its declared timeout
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async | timeout | sleep | exit code |
      | slow | UserPromptSubmit | *       | script | true  | 1       | 3     | 3         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done" and 1 background hook runs finish
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | slow      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hook processes record these lifecycle events:
      | hook | phase | exit code |
      | slow | start |           |
      | slow | end   | 3         |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: An async rewake Stop hook that exits 2 wakes the model once
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event | matcher | form   | async rewake | exit code | stderr     | on reentry |
      | keep | Stop  |         | script | true         | 2         | keep going | allow      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
      | Woke. |
    When the user prompts "say done" and the hook "keep" wakes the model once
    Then the hooks record these runs:
      | event | session | last assistant message | stop hook active | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Stop  | first   | Done.                  | false            | {project dir} |                 | keep      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | Stop  | first   | Woke.                  | true             | {project dir} |                 | keep      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role      | text                                                   |
      | 1    | user      | say done                                               |
      | 2    | user      | say done                                               |
      | 2    | assistant | Done.                                                  |
      | 2    | user      | Stop hook blocking error from command "Stop": keep going |
    Then the hooks show the user these rewake summaries:
      | text               |
      | Stop hook feedback |
    Then the hook processes record these lifecycle events:
      | hook | phase | exit code |
      | keep | start |           |
      | keep | end   | 2         |
      | keep | start |           |
      | keep | end   | 0         |

  Scenario: An async rewake Stop hook that wakes the model while another Stop hook runs wakes it once
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event | matcher | form   | async rewake | waits | exit code | stderr     | on reentry |
      | keep | Stop  |         | script | true         |       | 2         | keep going | allow      |
      | slow | Stop  |         | script |              | true  |           |            |            |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
      | Woke. |
    When the user prompts "say done" and the hook "keep" wakes the model while the stop hook "slow" runs
    Then the hooks record these runs in any order:
      | event | session | last assistant message | stop hook active | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Stop  | first   | Done.                  | false            | {project dir} |                 | keep      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | Stop  | first   | Done.                  | false            | {project dir} |                 | slow      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | Stop  | first   | Woke.                  | true             | {project dir} |                 | keep      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | Stop  | first   | Woke.                  | true             | {project dir} |                 | slow      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role      | text                                                     |
      | 1    | user      | say done                                                 |
      | 2    | user      | say done                                                 |
      | 2    | assistant | Done.                                                    |
      | 2    | user      | Stop hook blocking error from command "Stop": keep going |
    Then the hooks show the user these rewake summaries:
      | text               |
      | Stop hook feedback |
    Then the hook processes record these lifecycle events in any order:
      | hook | phase | exit code |
      | keep | start |           |
      | keep | end   | 2         |
      | keep | start |           |
      | keep | end   | 0         |
      | slow | start |           |
      | slow | end   | 0         |
      | slow | start |           |
      | slow | end   | 0         |

  Scenario: A hook process that a dead Pi left stops when Pi starts again
    Given pi runs on linux, where a load stops the hook processes of an earlier load
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | stderr  | rewake message           | rewake summary |
      | wake | UserPromptSubmit | *       | script | true         | true  | 2         | woke up | The hook woke the model. | wake finished  |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the user has prompted "say done" and the hook "wake" goes on in the background
    Given pi's process has died, leaving its hook processes running
    When the user starts pi again with the hooks recording
    Then no hook process is running
    Then the hooks record no runs
    Then the session reports no results

  Scenario: A hook process that its command's shell started and a dead Pi left stops when Pi starts again
    Given pi runs on linux, where a load stops the hook processes of an earlier load
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | arguments        | async rewake | waits |
      | wake | UserPromptSubmit | *       | script | ["\|\|", "true"] | true         | true  |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the user has prompted "say done" and the hook "wake" goes on in the background
    Given pi's process has died, leaving its hook processes running
    When the user starts pi again with the hooks recording
    Then no hook process is running
    Then the hooks record no runs
    Then the session reports no results

  Scenario: Reloading Pi stops its waiting hook processes
    Given pi runs on linux, where a load stops the hook processes of an earlier load
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event            | matcher | form   | async rewake | waits | exit code | stderr     |
      | wake   | SessionStart     | startup | script | true         | true  |           |            |
      | marker | UserPromptSubmit |         | script |              |       | 2         | not needed |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has started pi in the terminal and the hook "wake" goes on in the background
    When the user reloads pi in the terminal and then prompts "after the reload" with the hooks recording
    Then the hooks record these runs:
      | event            | session | prompt           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | after the reload | {project dir} |                 | marker    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then no hook process is running

  Scenario: Reloading Pi stops a plain async hook that is running
    Given pi runs on linux, where a load stops the hook processes of an earlier load
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event            | matcher | form   | async | waits | exit code | stderr     |
      | wake   | SessionStart     | startup | script | true  | true  |           |            |
      | marker | UserPromptSubmit |         | script |       |       | 2         | not needed |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has started pi in the terminal and the hook "wake" goes on in the background
    When the user reloads pi in the terminal and then prompts "after the reload" with the hooks recording
    Then the hooks record these runs:
      | event            | session | prompt           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | after the reload | {project dir} |                 | marker    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then no hook process is running

  Scenario: Reloading Pi stops a waiting hook process that its command's shell started
    Given pi runs on linux, where a load stops the hook processes of an earlier load
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event            | matcher | form   | arguments        | async rewake | waits | exit code | stderr     |
      | wake   | SessionStart     | startup | script | ["\|\|", "true"] | true         | true  |           |            |
      | marker | UserPromptSubmit |         | script |                  |              |       | 2         | not needed |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has started pi in the terminal and the hook "wake" goes on in the background
    When the user reloads pi in the terminal and then prompts "after the reload" with the hooks recording
    Then the hooks record these runs:
      | event            | session | prompt           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | after the reload | {project dir} |                 | marker    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then no hook process is running

  Scenario: A background hook process that ignores SIGTERM stops at its timeout
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | arguments        | async rewake | waits | sigterm | timeout |
      | wake | UserPromptSubmit | *       | script | ["\|\|", "true"] | true         | true  | ignore  | 1       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done" and the hook "wake" goes on in the background
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | wake      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hook processes record these lifecycle events:
      | hook | phase | exit code |
      | wake | start |           |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then no hook process is running

  Scenario: A project hook process that a dead Pi left stops when Pi starts again
    Given pi runs on linux, where a load stops the hook processes of an earlier load
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | stderr  | rewake message           | rewake summary |
      | wake | UserPromptSubmit | *       | script | true         | true  | 2         | woke up | The hook woke the model. | wake finished  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the user has prompted "say done" and the hook "wake" goes on in the background
    Given pi's process has died, leaving its hook processes running
    When the user starts pi again with the hooks recording
    Then no hook process is running
    Then the hooks record no runs
    Then the session reports no results

  Scenario: Reloading Pi stops the waiting hook processes of a project plugin
    Given pi runs on linux, where a load stops the hook processes of an earlier load
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event            | matcher | form   | async rewake | waits | exit code | stderr     |
      | wake   | SessionStart     | startup | script | true         | true  |           |            |
      | marker | UserPromptSubmit |         | script |              |       | 2         | not needed |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started pi in the terminal and the hook "wake" goes on in the background
    When the user reloads pi in the terminal and then prompts "after the reload" with the hooks recording
    Then the hooks record these runs:
      | event            | session | prompt           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | after the reload | {project dir} |                 | marker    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then no hook process is running

  Scenario: An async rewake PreToolUse hook does not hold up its tool call
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | form   | async rewake | waits |
      | check | PreToolUse | Bash    | script | true         | true  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo" and the hook "check" goes on in the background
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | check     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hook processes record these lifecycle events:
      | hook  | phase | exit code |
      | check | start |           |
    Then the model receives these calls:
      | call | role        | text                                         |
      | 1    | user        | run the echo                                 |
      | 2    | user        | run the echo                                 |
      | 2    | assistant   | tool call bash {"command":"echo from-model"} |
      | 2    | tool result | bash returned: from-model\n                  |

  Scenario: A plain async answer reaches the next tool result without waking the model
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async | waits | output |
      | note | UserPromptSubmit | *       | script | true  | true  | {"systemMessage":"note","hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"extra"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      |       | bash | {"command": "until [ -e {home}/hook-releases/tool ]; do sleep 0.1; done; echo released"} |
      | Done. |      |           |
    When the user prompts "run the tool" and the hook "note" answers while the tool runs
    Then the model receives these calls:
      | call | role        | text |
      | 1    | user        | run the tool |
      | 2    | user        | run the tool |
      | 2    | assistant   | tool call bash {"command":"until [ -e {home}/hook-releases/tool ]; do sleep 0.1; done; echo released"} |
      | 2    | tool result | bash returned: released\n |
      | 2    | user        | note |
      | 2    | user        | extra |
    Then the hooks show the user no messages
    Then the hooks show the user no rewake summaries

  Scenario: An async rewake hook that exits 2 while a tool runs reaches the model in the same turn
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | stderr  | rewake message           |
      | wake | UserPromptSubmit | *       | script | true         | true  | 2         | woke up | The hook woke the model. |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      |       | bash | {"command": "until [ -e {home}/hook-releases/tool ]; do sleep 0.1; done; echo released"} |
      | Done. |      |           |
    When the user prompts "run the tool" and the hook "wake" wakes the model while the tool runs
    Then the model receives these calls:
      | call | role        | text |
      | 1    | user        | run the tool |
      | 2    | user        | run the tool |
      | 2    | assistant   | tool call bash {"command":"until [ -e {home}/hook-releases/tool ]; do sleep 0.1; done; echo released"} |
      | 2    | tool result | bash returned: released\n |
      | 2    | user        | The hook woke the model. woke up |

  Scenario: An async rewake that reaches a running turn leaves stop hook active false for the Stop hooks of that turn
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | form   | async rewake | waits | exit code | stderr  | rewake message           |
      | wake | UserPromptSubmit | *       | script | true         | true  | 2         | woke up | The hook woke the model. |
      | stop | Stop             |         | script |              |       |           |         |                          |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      |       | bash | {"command": "until [ -e {home}/hook-releases/tool ]; do sleep 0.1; done; echo released"} |
      | Done. |      |           |
    When the user prompts "run the tool" and the hook "wake" wakes the model while the tool runs
    Then the hooks record these runs:
      | event            | session | prompt       | last assistant message | stop hook active | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | run the tool |                        |                  | {project dir} |                 | wake      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | Stop             | first   |              | Done.                  | false            | {project dir} |                 | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A hook moves to the background on its first line and finishes after its asyncTimeout
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "UserPromptSubmit": [{
            "hooks": [
              { "type": "command", "command": "trap 'printf stopped >> progress.txt; exit' TERM; printf started > progress.txt; echo '{\"async\":true,\"asyncTimeout\":125}'; sleep 2; printf finished >> progress.txt", "timeout": 30 }
            ]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                            |
      |       | bash | {"command":"printf turn >> progress.txt; sleep 3; cat progress.txt"} |
      | Done. |      |                                                                      |
    When the user prompts "read progress"
    Then the model receives these calls:
      | call | role        | text                                                                                |
      | 1    | user        | read progress                                                                       |
      | 2    | user        | read progress                                                                       |
      | 2    | assistant   | tool call bash {"command":"printf turn >> progress.txt; sleep 3; cat progress.txt"} |
      | 2    | tool result | bash returned: startedturnfinished                                                   |

  Scenario: An async rewake hook that exits 2 after its deadline cannot wake the model
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "UserPromptSubmit": [{
            "hooks": [
              { "type": "command", "command": "trap 'printf stopped > progress.txt; echo late >&2; exit 2' TERM; sleep 8", "timeout": 1, "asyncRewake": true }
            ]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                               |
      |       | bash | {"command":"sleep 3; cat progress.txt"} |
      | Done. |      |                                         |
    When the user prompts "read progress"
    Then the model receives these calls:
      | call | role        | text                                                   |
      | 1    | user        | read progress                                          |
      | 2    | user        | read progress                                          |
      | 2    | assistant   | tool call bash {"command":"sleep 3; cat progress.txt"} |
      | 2    | tool result | bash returned: stopped                                 |
    Then the hooks show the user no rewake summaries
