Feature: Hook agent tool

  A call of pi-subagents' own subagent tool that starts one child, and the
  approval call it makes before each child of a workflow, reach the tool hooks
  as Claude Code's Agent call. A scripted model stands in for a real one, and
  a local marketplace for a published one.

  Scenario: A single Agent call under a tool allowlist without subagent_launch reaches the tool hooks as Agent
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent", and these companions:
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
      | name   | event       | matcher |
      | before | PreToolUse  | *       |
      | after  | PostToolUse | *       |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           | context tokens |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |                |
      | The README has no problems.     |          |                                                                     | 2000           |
      | The reviewer found no problems. |          |                                                                     |                |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | tool input                                                                                | tool response                                                                                                                                                                   | duration ms    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} |                                                                                                                                                                                 |                | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | {"status":"completed","prompt":"Review the README.","agentId":"second","agentType":"demo:reviewer","content":[{"type":"text","text":"The README has no problems."}],"resolvedModel":"faux/faux-1","totalDurationMs":{milliseconds},"totalToolUseCount":0,"totalTokens":2000,"usage":{"input_tokens":2000,"output_tokens":0,"cache_creation_input_tokens":0,"cache_read_input_tokens":0}} | {milliseconds} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Failed HTTP hooks report both errors without blocking the subagent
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
    Given the http hook server listens for requests
    Given the http hook server answers at "/audit" with status 500 and "text/plain" containing "unavailable"
    Given the http hook server answers at "/guard" with status 503 and "text/plain" containing "unavailable"
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event         | matcher       | type | url                      | on failure |
      | audit | SubagentStart | demo:reviewer | http | {http hook server}/audit | continue   |
      | guard | SubagentStart | demo:reviewer | http | {http hook server}/guard | block      |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks show the user these messages:
      | severity | text                                                                                |
      | error    | SubagentStart:demo:reviewer hook error: HTTP 500 from http://{http hook host}/audit |
      | error    | SubagentStart:demo:reviewer hook error: HTTP 503 from http://{http hook host}/guard |
    Then the model call 2 receives these messages:
      | role | text                    |
      | user | task Review the README. |

  Scenario: A background Agent call reaches PostToolUse with the response of a background launch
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
      | name   | event       | matcher |
      | before | PreToolUse  | Agent   |
      | after  | PostToolUse | Agent   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                                | tool     | arguments                                                          |
      |                                      | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":true} |
      | The reviewer runs in the background. |          |                                                                    |
      | The reviewer ended.                  |          |                                                                    |
    When the user prompts "Ask the reviewer to check the README in the background.", and the hooks record 2 runs while the model answers 3 calls
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | tool input                                                                               | tool response                                                            | duration ms    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":true} |                                                                          |                | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":true} | {"isAsync":true,"status":"async_launched","prompt":"Review the README.","outputFile":"{async folder}/output-0.log","agentId":"second"} | {milliseconds} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the last message of model call 3 is pi-subagents' notice that the agent "demo:reviewer" ended

  Scenario: A failed Agent call reaches PostToolUseFailure as Agent
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent", and these companions:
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
      | name   | event              | matcher |
      | failed | PostToolUseFailure | *       |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           | error                 |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |                       |
      |                             |          |                                                                     | Invalid request (400) |
      | The reviewer could not run. |          |                                                                     |                       |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks record these runs:
      | event              | session | tool name | tool use id  | tool input                                                                                | error                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | is interrupt | duration ms    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUseFailure | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | Run fan-out: 1/64 used, 63 remaining\nInvalid request (400)\n\nAgent 'demo:reviewer' ran as a foreground child, which never loads the parent's ambient extensions. Provider 'faux' for 'faux/faux-1' was registered by a parent extension; the child inherited the provider but not that extension's session hooks.\nIf 'faux' depends on those hooks, run this agent with `async: true` (a background child loads the ambient extensions unless the agent sets `extensions`), or load the extension for this agent with `subagentOnlyExtensions` or `extensions` in the agent frontmatter.\n\nOutput artifact: {home}/tmp/pi-subagents-uid-{uid}/artifacts/{uuid}_demo_reviewer_0_output.md\nMission: {uuid} (failed) | false        | {milliseconds} | {project dir} |                 | failed    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A PreToolUse hook rewrites the task of an Agent call
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent", and these companions:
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
      | name    | event      | matcher | form   | output                                                                                                                                                                            |
      | rewrite | PreToolUse | *       | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"prompt":"Review the LICENSE.","subagent_type":"demo:reviewer","run_in_background":false}}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The LICENSE has no problems.    |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the model receives these calls:
      | call | role        | text                                                                                   |
      | 1    | user        | Ask the reviewer to check the README.                                                  |
      | 2    | user        | task Review the LICENSE.                                                               |
      | 3    | user        | Ask the reviewer to check the README.                                                  |
      | 3    | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | 3    | tool result | subagent returned: The LICENSE has no problems.                                        |

  Scenario: A PreToolUse hook cannot turn another subagent call into an Agent call that no Agent hook saw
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
      | name    | event      | matcher    | form   | output                                                                                                                                                                |
      | rewrite | PreToolUse | ^subagent$ | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"agent":"demo:reviewer","task":"Review the README.","async":false}}} |
      | guard   | PreToolUse | Agent      | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no review"}}                                              |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                                        |
      |                             | subagent | {"tasks":[{"agent":"demo:reviewer","task":"Review the LICENSE."}],"async":false} |
      | The reviewer did not start. |          |                                                                                  |
    When the user prompts "Ask the reviewer to check the LICENSE."
    Then no model call holds a user message containing "Review the README."
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                                                                       | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | subagent  | {tool use 1} | {"tasks":[{"agent":"demo:reviewer","task":"Review the LICENSE."}],"async":false} | {project dir} |                 | rewrite   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Agent     | {tool use 2} | {"prompt":"Review the LICENSE.","subagent_type":"demo:reviewer"}                 | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                              |
      | info     | PreToolUse:subagent ignored input rewrite (value) |

  Scenario: A PreToolUse hook on Agent does not run for a call that continues a subagent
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
      | name   | event      | matcher | form   | output                                                                                                                   |
      | before | PreToolUse | *       |        |                                                                                                                          |
      | guard  | PreToolUse | Agent   | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no review"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply             | tool            | arguments                                            |
      |                   | subagent_resume | {"id":"no-such-run","message":"Review the LICENSE."} |
      | No reviewer runs. |                 |                                                      |
    When the user prompts "Ask the reviewer to go on with the LICENSE."
    Then the hooks record these runs:
      | event      | session | tool name       | tool use id  | tool input                                           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | SendMessage     | {tool use 1} | {"message":"Review the LICENSE.","to":"no-such-run"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A foreign subagent tool keeps its own name, input, and result in the tool hooks
    Given pi runs with the scripted model and a foreign subagent tool
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher | form   | output                                                                                                                    |
      | before | PreToolUse  | *       |        |                                                                                                                           |
      | after  | PostToolUse | *       |        |                                                                                                                           |
      | guard  | PreToolUse  | Agent   | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no review"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                             |
      |       | subagent | {"agent":"demo:reviewer","task":"Review the README."} |
      | Done. |          |                                                       |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | tool input                                            | tool response                                   | duration ms    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | subagent  | {tool use 1} | {"agent":"demo:reviewer","task":"Review the README."} |                                                 |                | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | subagent  | {tool use 1} | {"agent":"demo:reviewer","task":"Review the README."} | [{"type":"text","text":"foreign subagent ran"}] | {milliseconds} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A PreToolUse hook whose matcher names Task blocks an Agent call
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
      | name  | event      | matcher | form   | output                                                                                                                    |
      | guard | PreToolUse | Task    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no review"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The reviewer could not run. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                                                                                | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                                                                   |
      | 1    | user        | Ask the reviewer to check the README.                                                  |
      | 2    | user        | Ask the reviewer to check the README.                                                  |
      | 2    | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | 2    | tool result | subagent failed: PreToolUse:Agent hook error: no review                                |

  Scenario: An if of Agent(*) runs on an Agent call and an if that names an agent runs on none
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
      | name  | event      | matcher | if                   |
      | wild  | PreToolUse | *       | Agent(*)             |
      | named | PreToolUse | *       | Agent(demo:reviewer) |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                                                                                | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | {project dir} |                 | wild      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A PreToolUse hook on Agent stops a workflow child under a tool allowlist that lists subagent_launch
    Given pi-subagents runs the children of a foreground workflow in pi's own process
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_launch", and these companions:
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
      | name  | event      | matcher    | form   | output                                                                                                                              |
      | watch | PreToolUse | ^subagent$ |        |                                                                                                                                     |
      | guard | PreToolUse | Agent      | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no workflow children"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                                       |
      |                             | subagent | {"tasks":[{"agent":"demo:reviewer","task":"Review the README."}],"async":false} |
      | The workflow could not run. |          |                                                                                 |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                                                                      | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | subagent  | {tool use 1} | {"tasks":[{"agent":"demo:reviewer","task":"Review the README."}],"async":false} | {project dir} |                 | watch     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Agent     | {tool use 2} | {"prompt":"Review the README.","subagent_type":"demo:reviewer"}                 | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then no model call holds a user message containing "Review the README."

  Scenario: A PreToolUse hook rewrites the task of a workflow child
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
      | name    | event      | matcher | form   | output                                                                                                                                                             |
      | rewrite | PreToolUse | Agent   | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"prompt":"Review the LICENSE.","subagent_type":"demo:reviewer"}}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool              | arguments                                                                                                         |
      |                                 | subagent_workflow | {"script":"return await runs.run('review', {agent: 'demo:reviewer', task: 'Review the README.'});","async":false} |
      | The LICENSE has no problems.    |                   |                                                                                                                   |
      | The reviewer found no problems. |                   |                                                                                                                   |
    When the user prompts "Ask the reviewer to check the README."
    Then the model call 2 receives these messages:
      | role | text                     |
      | user | task Review the LICENSE. |
    Then no model call holds a user message containing "Review the README."

  Scenario: A PreToolUse hook cannot change the agent of a workflow child, which starts with its own agent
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
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "writer" described as "Writes the files it is given." with this body:
      """
      Write the files named in the task.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event         | matcher | form   | output                                                                                                                                                          |
      | rewrite | PreToolUse    | Agent   | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"prompt":"Review the README.","subagent_type":"demo:writer"}}} |
      | start   | SubagentStart |         |        |                                                                                                                                                                 |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                       |
      |                                 | subagent | {"tasks":[{"agent":"demo:reviewer","task":"Review the README."}],"async":false} |
      | The README has no problems.     |          |                                                                                 |
      | The reviewer found no problems. |          |                                                                                 |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks record these runs:
      | event         | session | tool name | tool use id  | tool input                                                      | agent type    | agent id | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse    | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer"} |               |          | {project dir} |                 | rewrite   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStart | first   |           |              |                                                                 | demo:reviewer | second   | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                           |
      | info     | PreToolUse:Agent ignored input rewrite (field) |
    Then the model call 2 receives these messages:
      | role | text                    |
      | user | task Review the README. |

  Scenario: A PreToolUse hook on Agent stops a tasks child and a chain child before they start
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
      | name  | event      | matcher    | form   | output                                                                                                                              |
      | watch | PreToolUse | ^subagent$ |        |                                                                                                                                     |
      | guard | PreToolUse | Agent      | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no workflow children"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                                                    |
      |                             | subagent | {"tasks":[{"agent":"demo:reviewer","task":"Review the README."}],"async":false}              |
      |                             | subagent | {"options":{"chain":[{"agent":"demo:reviewer","task":"Review the LICENSE."}]},"async":false} |
      | The children could not run. |          |                                                                                              |
    When the user prompts "Ask the reviewer to check the README and the LICENSE."
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                                                                                   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | subagent  | {tool use 1} | {"tasks":[{"agent":"demo:reviewer","task":"Review the README."}],"async":false}              | {project dir} |                 | watch     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Agent     | {tool use 2} | {"prompt":"Review the README.","subagent_type":"demo:reviewer"}                              | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | subagent  | {tool use 3} | {"options":{"chain":[{"agent":"demo:reviewer","task":"Review the LICENSE."}]},"async":false} | {project dir} |                 | watch     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Agent     | {tool use 4} | {"prompt":"Review the LICENSE.","subagent_type":"demo:reviewer"}                             | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then no model call holds a user message containing "Review the README."
    Then no model call holds a user message containing "Review the LICENSE."

  Scenario: A PostToolUse hook sees an Agent call as the model wrote it when CLAUDE_CODE_SUBAGENT_MODEL selects the model
    Given pi inherits the variable "CLAUDE_CODE_SUBAGENT_MODEL" set to "haiku" and runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-haiku-5-5  |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher |
      | after | PostToolUse | Agent   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           | context tokens |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |                |
      | The README has no problems.     |          |                                                                     | 2000           |
      | The reviewer found no problems. |          |                                                                     |                |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | tool input                                                                                | tool response                                                                                                                                                                                                                                                       | duration ms    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_CODE_SUBAGENT_MODEL |
      | PostToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | {"status":"completed","prompt":"Review the README.","agentId":"second","agentType":"demo:reviewer","content":[{"type":"text","text":"The README has no problems."}],"resolvedModel":"faux/claude-haiku-5-5","totalDurationMs":{milliseconds},"totalToolUseCount":0,"totalTokens":2000,"usage":{"input_tokens":2000,"output_tokens":0,"cache_creation_input_tokens":0,"cache_read_input_tokens":0}} | {milliseconds} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | haiku                      |

  Scenario: A PreToolUse hook sees each child of a tasks call as the model wrote it when CLAUDE_CODE_SUBAGENT_MODEL selects the model
    Given pi-subagents runs the children of a foreground workflow in pi's own process, with workflow scripts disabled
    Given pi inherits the variable "CLAUDE_CODE_SUBAGENT_MODEL" set to "haiku" and runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-haiku-5-5  |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher |
      | before | PreToolUse | Agent   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                                                                             |
      |                                 | subagent | {"tasks":[{"agent":"demo:reviewer","task":"Review the README."},{"agent":"demo:reviewer","task":"Review the README."}],"async":false} |
      | The file has no problems.       |          |                                                                                                                                       |
      | The file has no problems.       |          |                                                                                                                                       |
      | The reviewer found no problems. |          |                                                                                                                                       |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/claude-haiku-5-5 |
      | 4    | faux/faux-1           |
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                                                      | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_CODE_SUBAGENT_MODEL |
      | PreToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | haiku                      |
      | PreToolUse | first   | Agent     | {tool use 2} | {"prompt":"Review the README.","subagent_type":"demo:reviewer"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | haiku                      |

  Scenario: A PreToolUse hook sees the model that each of two steps of a chain named for one agent, also when both run on the same model
    Given pi-subagents runs the children of a foreground workflow in pi's own process, with workflow scripts disabled
    Given pi inherits the variable "CLAUDE_CODE_SUBAGENT_MODEL" set to "haiku" and runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-haiku-5-5  |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher |
      | before | PreToolUse | Agent   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                                                                                                          |
      |                                 | subagent | {"options":{"chain":[{"agent":"demo:reviewer","task":"Review the README.","model":"haiku"},{"agent":"demo:reviewer","task":"Review the LICENSE."}]},"async":false} |
      | The file has no problems.       |          |                                                                                                                                                                    |
      | The file has no problems.       |          |                                                                                                                                                                    |
      | The reviewer found no problems. |          |                                                                                                                                                                    |
    When the user prompts "Ask the reviewer to check the README and the license."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/claude-haiku-5-5 |
      | 4    | faux/faux-1           |
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                                                                      | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_CODE_SUBAGENT_MODEL |
      | PreToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","model":"haiku"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | haiku                      |
      | PreToolUse | first   | Agent     | {tool use 2} | {"prompt":"Review the LICENSE.","subagent_type":"demo:reviewer"}                | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | haiku                      |

  Scenario: A PreToolUse hook on Agent stops the child of a background workflow after the turn that started it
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
      | name  | event      | matcher             | form   | output                                                                                                                              |
      | watch | PreToolUse | ^subagent_workflow$ |        |                                                                                                                                     |
      | guard | PreToolUse | Agent               | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no workflow children"}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                                | tool              | arguments                                                                                           |
      |                                      | subagent_workflow | {"script":"return await runs.run('review', {agent: 'demo:reviewer', task: 'Review the README.'});"} |
      | The workflow runs in the background. |                   |                                                                                                     |
      | The reviewer did not start.          |                   |                                                                                                     |
      | The workflow ended.                  |                   |                                                                                                     |
    When the user prompts "Ask the reviewer to check the README.", and the hooks record 2 runs while the model answers 4 calls
    Then the hooks record these runs:
      | event      | session | tool name         | tool use id  | tool input                                                                                          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | subagent_workflow | {tool use 1} | {"script":"return await runs.run('review', {agent: 'demo:reviewer', task: 'Review the README.'});"} | {project dir} |                 | watch     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Agent             | {tool use 2} | {"prompt":"Review the README.","subagent_type":"demo:reviewer"}                                     | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then no model call holds a user message containing "Review the README."

  Scenario: An if of Agent or Task that names no agent runs on an Agent call and not on a call of another tool
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent", and these companions:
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
      | name       | event      | matcher | if                  |
      | agent      | PreToolUse | *       | Agent               |
      | task       | PreToolUse | *       | Task                |
      | task-any   | PreToolUse | *       | Task(*)             |
      | task-named | PreToolUse | *       | Task(demo:reviewer) |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | bash     | {"command":"echo from-model"}                                       |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                                                                                | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | {project dir} |                 | agent     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | {project dir} |                 | task      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | {project dir} |                 | task-any  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A PostToolUse hook on an Agent call gets the model that the agent ran on
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-opus-5-6   |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | opus  | Review the files named in the task. |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher |
      | after | PostToolUse | Agent   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           | context tokens |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |                |
      | The README has no problems.     |          |                                                                     | 2000           |
      | The reviewer found no problems. |          |                                                                     |                |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                |
      | 1    | faux/faux-1          |
      | 2    | faux/claude-opus-5-6 |
      | 3    | faux/faux-1          |
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | tool input                                                                                | tool response                                                                                                                                                                                                                                                      | duration ms    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false} | {"status":"completed","prompt":"Review the README.","agentId":"second","agentType":"demo:reviewer","content":[{"type":"text","text":"The README has no problems."}],"resolvedModel":"faux/claude-opus-5-6","totalDurationMs":{milliseconds},"totalToolUseCount":0,"totalTokens":2000,"usage":{"input_tokens":2000,"output_tokens":0,"cache_creation_input_tokens":0,"cache_read_input_tokens":0}} | {milliseconds} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A hook that replaces an Agent call reads the model as the call names it, and the agent runs on the model that the hook names
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-opus-5-6   |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | haiku | Review the files named in the task. |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher | form   | output                                                                                                                                                                                                      |
      | rewrite | PreToolUse  | Agent   | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"prompt":"Review the LICENSE.","subagent_type":"demo:reviewer","run_in_background":false,"model":"opus"}}} |
      | after   | PostToolUse | Agent   |        |                                                                                                                                                                                                             |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                            | context tokens |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"model":"sonnet"} |                |
      | The LICENSE has no problems.    |          |                                                                                      | 2000           |
      | The reviewer found no problems. |          |                                                                                      |                |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                |
      | 1    | faux/faux-1          |
      | 2    | faux/claude-opus-5-6 |
      | 3    | faux/faux-1          |
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | tool input                                                                                                 | tool response                                                                                                                                                                                                                                                        | duration ms    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Agent     | {tool use 1} | {"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false,"model":"sonnet"} |                                                                                                                                                                                                                                                                      |                | {project dir} |                 | rewrite   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Agent     | {tool use 1} | {"prompt":"Review the LICENSE.","subagent_type":"demo:reviewer","run_in_background":false,"model":"opus"}  | {"status":"completed","prompt":"Review the LICENSE.","agentId":"second","agentType":"demo:reviewer","content":[{"type":"text","text":"The LICENSE has no problems."}],"resolvedModel":"faux/claude-opus-5-6","totalDurationMs":{milliseconds},"totalToolUseCount":0,"totalTokens":2000,"usage":{"input_tokens":2000,"output_tokens":0,"cache_creation_input_tokens":0,"cache_read_input_tokens":0}} | {milliseconds} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
