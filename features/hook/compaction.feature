Feature: Hook compaction

  A compaction runs the PostCompact hooks of a bridged plugin with its trigger, and after /compact the user
  sees how each hook ended, as in Claude Code. A scripted model stands in for a real one: it reports its
  context usage and answers the summary call. A local marketplace stands in for a published one.

  Scenario: A turn that fills the context window runs PostCompact with trigger auto
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event       | matcher |
      | post | PostCompact | *       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      | context tokens |
      | Hello.     | 120000         |
      | Summary A. |                |
    When the user prompts "hello"
    Then the hooks record these runs:
      | event       | session | trigger | compact summary                                                          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostCompact | first   | auto    | No prior history.\n\n---\n\n**Turn Context (split turn):**\n\nSummary A. | {project dir} |                 | post      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: After a manual compaction one notice lists how each PostCompact hook ended
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher | form        | arguments | output                                         | stderr    | exit code | timeout | sleep | on failure |
      | slow    | PostCompact | *       | script      |           |                                                |           |           | 1       | 3     |            |
      | saved   | PostCompact | *       | script      |           | notes saved                                    |           |           |         |       |            |
      | quiet   | PostCompact | *       | script      |           |                                                |           |           |         |       |            |
      | json    | PostCompact | *       | script      |           | {"systemMessage":"compacted","continue":false} |           |           |         |       |            |
      | invalid | PostCompact | *       | script      |           | {"systemMessage":9}                            |           |           |         |       |            |
      | broken  | PostCompact | *       | script      |           |                                                | disk full | 1         |         |       |            |
      | refused | PostCompact | *       | script      |           |                                                | not now   | 2         |         |       |            |
      | strict  | PostCompact | *       | script      |           |                                                | boom      | 1         |         |       | block      |
      | tagged  | PostCompact | *       | exec script | ["note"]  |                                                |           |           |         |       |            |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      |
      | Hello.     |
      | Summary A. |
    Given the user has prompted "hello" with the hooks recording
    When the user compacts the session with the hooks recording
    Then the hooks show the user these messages:
      | severity | text |
      | info     | PostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/slow.sh] failed: Hook cancelled\nPostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/saved.sh] completed successfully: notes saved\nPostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/quiet.sh] completed successfully\nPostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/json.sh] completed successfully: {"systemMessage":"compacted","continue":false}\nPostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/invalid.sh] failed: Hook JSON output validation failed\nPostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/broken.sh] failed: disk full\nPostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/refused.sh] failed: not now\nPostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/strict.sh] failed: failed; blocking because onFailure is "block"\nboom\nPostCompact [${CLAUDE_PLUGIN_ROOT}/hooks/tagged.sh note] completed successfully |

  Scenario: After a manual compaction the notice lists each PostCompact HTTP hook
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the http hook server listens for requests
    Given the http hook server answers at "/message" with status 200 and "application/json" containing '{"systemMessage":"compacted"}'
    Given the http hook server answers at "/quiet" with status 200 and "application/json" containing ""
    Given the http hook server answers at "/blocked" with status 200 and "application/json" containing '{"decision":"block","reason":"not now"}'
    Given the http hook server answers at "/down" with status 500 and "text/plain" containing "disk full"
    Given the http hook server answers at "/strict" with status 500 and "text/plain" containing "disk full"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name    | event       | matcher | type | url                        | on failure |
      | message | PostCompact | *       | http | {http hook server}/message |            |
      | quiet   | PostCompact | *       | http | {http hook server}/quiet   |            |
      | blocked | PostCompact | *       | http | {http hook server}/blocked |            |
      | down    | PostCompact | *       | http | {http hook server}/down    |            |
      | strict  | PostCompact | *       | http | {http hook server}/strict  | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      |
      | Hello.     |
      | Summary A. |
    Given the user has prompted "hello" with the hooks recording
    When the user compacts the session with the hooks recording
    Then the hooks show the user these messages:
      | severity | text |
      | info     | PostCompact [http://{http hook host}/message] completed successfully: {"systemMessage":"compacted"}\nPostCompact [http://{http hook host}/quiet] completed successfully\nPostCompact [http://{http hook host}/blocked] completed successfully: not now\nPostCompact [http://{http hook host}/down] failed: HTTP 500 from http://{http hook host}/down\nPostCompact [http://{http hook host}/strict] failed: failed; blocking because onFailure is "block"\nHTTP 500 from http://{http hook host}/strict |

  Scenario: An automatic compaction shows nothing for a PostCompact hook that exits 2
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher | form   | stderr  | exit code |
      | refused | PostCompact | *       | script | not now | 2         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      | context tokens |
      | Hello.     | 120000         |
      | Summary A. |                |
    When the user prompts "hello"
    Then the hooks record these runs:
      | event       | session | trigger | compact summary                                                          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostCompact | first   | auto    | No prior history.\n\n---\n\n**Turn Context (split turn):**\n\nSummary A. | {project dir} |                 | refused   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user no messages

  Scenario: A compaction after a context overflow runs PostCompact with trigger auto
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event       | matcher |
      | post | PostCompact | *       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      | error                                              |
      | Hello.     |                                                    |
      |            | prompt is too long: 200000 tokens > 128000 maximum |
      | Summary A. |                                                    |
      | Summary B. |                                                    |
      | Retried.   |                                                    |
    Given the user has prompted "hello" with the hooks recording
    When the user prompts "again"
    Then the hooks record these runs:
      | event       | session | trigger | compact summary                                                   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostCompact | first   | auto    | Summary A.\n\n---\n\n**Turn Context (split turn):**\n\nSummary B. | {project dir} |                 | post      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A trigger matcher auto selects the PreCompact and PostCompact runs of an automatic compaction
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event       | matcher |
      | pre-manual  | PreCompact  | manual  |
      | pre-auto    | PreCompact  | auto    |
      | post-manual | PostCompact | manual  |
      | post-auto   | PostCompact | auto    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      | context tokens |
      | Hello.     | 120000         |
      | Summary A. |                |
    When the user prompts "hello"
    Then the hooks record these runs:
      | event       | session | trigger | custom instructions | compact summary                                                          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreCompact  | first   | auto    | null                |                                                                          | {project dir} |                 | pre-auto  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostCompact | first   | auto    |                     | No prior history.\n\n---\n\n**Turn Context (split turn):**\n\nSummary A. | {project dir} |                 | post-auto | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: The prompt after a compaction whose PostCompact hooks fail reaches the model without their output
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher | form   | output                                         | stderr    | exit code |
      | json    | PostCompact | *       | script | {"systemMessage":"compacted","continue":false} |           |           |
      | broken  | PostCompact | *       | script |                                                | disk full | 1         |
      | refused | PostCompact | *       | script |                                                | not now   | 2         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      |
      | Hello.     |
      | Summary A. |
      | Next.      |
    Given the user has prompted "hello" with the hooks recording
    Given the user has compacted the session with the hooks recording
    When the user prompts "next"
    Then the model receives these calls:
      | call | role      | text                                                                                                                                                                                   |
      | 3    | user      | The conversation history before this point was compacted into the following summary:\n\n<summary>\nNo prior history.\n\n---\n\n**Turn Context (split turn):**\n\nSummary A.\n</summary> |
      | 3    | assistant | Hello.                                                                                                                                                                                 |
      | 3    | user      | next                                                                                                                                                                                   |

  Scenario: Each hook of a compaction reads its own event name in hook_event_name
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the http hook server listens for requests
    Given the http hook server answers at "/pre" with status 200 and "application/json" containing ""
    Given the http hook server answers at "/post" with status 200 and "application/json" containing ""
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event        | matcher | type    | url                     |
      | pre   | PreCompact   | *       | http    | {http hook server}/pre  |
      | start | SessionStart | compact | command |                         |
      | post  | PostCompact  | *       | http    | {http hook server}/post |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      |
      | Hello.     |
      | Summary A. |
    Given the user has prompted "hello" with the hooks recording
    When the user compacts the session with the hooks recording
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                                           |
      | POST   | /pre           | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreCompact","trigger":"manual","custom_instructions":null}                                                                          |
      | POST   | /post          | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PostCompact","trigger":"manual","compact_summary":"No prior history.\\n\\n---\\n\\n**Turn Context (split turn):**\\n\\nSummary A."} |
    Then the hooks record these runs:
      | event        | session | source  | model  | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                           | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionStart | first   | compact | faux-1 | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An automatic compaction gives the PreCompact hook the trigger auto and no custom instructions
    Given pi keeps only one recent token when the hooks session compacts
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event      | matcher |
      | pre  | PreCompact | *       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      | context tokens |
      | Hello.     | 120000         |
      | Summary A. |                |
    When the user prompts "hello"
    Then the hooks record these runs:
      | event      | session | trigger | custom instructions | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreCompact | first   | auto    | null                | {project dir} |                 | pre       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
