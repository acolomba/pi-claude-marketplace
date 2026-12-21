Feature: Hook HTTP sessions

  A plugin can send its final HTTP event only after a turn. Child sessions obey the URL list.
  Pi loads only the user's hooks in an untrusted project.
  A local server records requests and a command hook records when Pi ends the session.

  Rule: A session must start a turn before its final HTTP request

    Background:
      Given the http hook server accepts session events at "/end"
      Given the marketplace "witness" is published as a dir source
      Given the marketplace "witness" offers these plugins:
        | name  | version |
        | audit | 1.0.0   |
      Given the published plugin "audit" of the marketplace "witness" has these http hooks:
        | name   | event        | matcher | type    | url                      | on failure |
        | start  | SessionStart | *       | http    | {http hook server}/start |            |
        | report | SessionEnd   | *       | http    | {http hook server}/end   | block      |
        | record | SessionEnd   | *       | command |                          |            |
      Given the marketplace "witness" is added to the user scope
      Given the user has run "/claude:plugin install audit@witness --scope user"
      Given pi runs with the scripted model

    Scenario Outline: A plugin command stays offline through process exit
      Given the marketplace "tools" is published as a dir source
      Given the marketplace "tools" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the marketplace "tools" is added to the project scope
      Given the user has run "/claude:plugin install demo@tools --scope project"
      When the user runs "/claude:plugin <command> --scope project" in pi's json mode
      Then the command reports "demo@tools" as "<status>" before the session ends with these results:
        | kind   | needs reload | marketplace status |
        | <kind> | <reload>     | <marketplace>      |
      Then the session end command records only "other"
      Then the http hook server receives no session requests

      Examples:
        | command                  | kind        | status      | reload | marketplace |
        | list                     | cascade     | installed   | false  |             |
        | info demo@tools          | plugin-info | installed   | false  |             |
        | uninstall demo@tools     | cascade     | uninstalled | true   |             |
        | marketplace remove tools | cascade     | uninstalled | true   | removed     |

    Scenario: An untouched load without autoapply stays offline through exit
      When the user closes pi without another turn
      Then the session end command records only "other"
      Then the http hook server receives no session requests

    Scenario: Reloading plugins sends no HTTP hook request
      When the user reloads pi
      Then the session reports no results
      When the user closes pi without another turn
      Then the session end command records only "other"
      Then the http hook server receives no session requests

    Scenario: An ordinary session sends its final HTTP event
      Given the scripted model plays these steps:
        | reply |
        | Done. |
      Given the user has prompted "finish"
      When the user closes pi without another turn
      Then the session end command records only "other"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                     |
        | POST   | /end           | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"SessionEnd","reason":"other"} |

    Scenario: A failed HTTP hook cannot block the next session
      Given the http hook server returns an error at "/end"
      Given the scripted model plays these steps:
        | reply |
        | Done. |
      Given the user has prompted "finish"
      When the user starts a new pi session and the session hook connection closes
      Then the session reports no results
      Then the session end command records only "clear"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                     |
        | POST   | /end           | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"SessionEnd","reason":"clear"} |

    Scenario: A slow HTTP hook cannot hold session shutdown
      Given the http hook server leaves the session request at "/end" unanswered
      Given the scripted model plays these steps:
        | reply |
        | Done. |
      Given the user has prompted "finish"
      When the user starts a new pi session and the session hook connection closes
      Then the session reports no results
      Then the session end command records only "clear"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                     |
        | POST   | /end           | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"SessionEnd","reason":"clear"} |

  @mcp
  Rule: A background child sends only allowed tool events

    Background:
      Given the http hook server denies tool calls at "/child" with "Child denied"
      Given the marketplace "tools" is published as a dir source
      Given the marketplace "tools" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the published plugin "demo" of the marketplace "tools" has these http hooks:
        | name   | event            | matcher | type | url                       |
        | guard  | PreToolUse       | Bash    | http | {http hook server}/child  |
        | prompt | UserPromptSubmit | *       | http | {http hook server}/prompt |
      Given the marketplace "tools" is added to the user scope
      Given the user has run "/claude:plugin install demo@tools --scope user"
      Given the append section of pi's system prompt holds pi-subagents' tag for the agent "demo:runner" and the body ""

    Scenario: A child session posts its own tool event
      Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"echo checked"} |
        | Done. |      |                            |
      When the user prompts "run the echo" in pi's startup session
      Then the child's http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                                                                 |
        | POST   | /child         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo checked"},"tool_use_id":"{tool use 1}","agent_type":"demo:runner","agent_id":"{session id}"} |
      Then the model receives these calls:
        | call | role        | text                                                  |
        | 1    | user        | run the echo                                          |
        | 2    | user        | run the echo                                          |
        | 2    | assistant   | tool call bash {"command":"echo checked"}             |
        | 2    | tool result | bash failed: PreToolUse:Bash hook error: Child denied |

    Scenario: The HTTP allowlist applies in an unattended child
      Given a config in scope user and layer local, with this text:
        """
        {"allowedHttpHookUrls":[]}
        """
      Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"echo checked"} |
        | Done. |      |                            |
      When the user prompts "run the echo" in pi's startup session
      Then the http hook server receives no session requests
      Then the model receives these calls:
        | call | role        | text                                      |
        | 1    | user        | run the echo                              |
        | 2    | user        | run the echo                              |
        | 2    | assistant   | tool call bash {"command":"echo checked"} |
        | 2    | tool result | bash returned: checked\n                  |

  Rule: Project hooks require trust

    Scenario: Only the user's HTTP hooks run in an untrusted project
      Given the project holds a pi settings file
      Given pi runs with the scripted model in an untrusted project
      Given the http hook server denies tool calls at "/user" with "User denied"
      Given the http hook server denies tool calls at "/project" with "Project denied"
      Given the marketplace "tools" is published as a dir source
      Given the marketplace "tools" offers these plugins:
        | name     | version |
        | personal | 1.0.0   |
        | local    | 1.0.0   |
      Given the published plugin "personal" of the marketplace "tools" has these http hooks:
        | name  | event      | matcher | type | url                     |
        | guard | PreToolUse | Bash    | http | {http hook server}/user |
      Given the published plugin "local" of the marketplace "tools" has these http hooks:
        | name  | event      | matcher | type | url                        |
        | guard | PreToolUse | Bash    | http | {http hook server}/project |
      Given the marketplace "tools" is added to the user scope
      Given the marketplace "tools" is added to the project scope
      Given the user has run "/claude:plugin install personal@tools --scope user"
      Given the user has run "/claude:plugin install local@tools --scope project"
      Given the user has started a new pi session
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"echo checked"} |
        | Done. |      |                            |
      When the user prompts "run the echo"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                            |
        | POST   | /user          | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo checked"},"tool_use_id":"{tool use 1}"} |
      Then the model receives these calls:
        | call | role        | text                                                 |
        | 1    | user        | run the echo                                         |
        | 2    | user        | run the echo                                         |
        | 2    | assistant   | tool call bash {"command":"echo checked"}            |
        | 2    | tool result | bash failed: PreToolUse:Bash hook error: User denied |

  Rule: Print mode checks the same URL list

    Scenario: Print mode sends the tool event only to an allowed URL
      Given pi runs with the scripted model
      Given the http hook server denies tool calls at "/user" with "User denied"
      Given the http hook server denies tool calls at "/other" with "Other denied"
      Given the marketplace "tools" is published as a dir source
      Given the marketplace "tools" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the published plugin "demo" of the marketplace "tools" has these http hooks:
        | name  | event      | matcher | type | url                      |
        | guard | PreToolUse | Bash    | http | {http hook server}/user  |
        | other | PreToolUse | Bash    | http | {http hook server}/other |
      Given the marketplace "tools" is added to the user scope
      Given the user has run "/claude:plugin install demo@tools --scope user"
      Given a config in scope user and layer local, with this text:
        """
        {"allowedHttpHookUrls":["http://127.0.0.1:*/user"]}
        """
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"echo checked"} |
        | Done. |      |                            |
      When the user runs "run the echo" in pi's print mode
      Then pi's print mode exits with code 0 and prints the reply "Done."
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                            |
        | POST   | /user          | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo checked"},"tool_use_id":"{tool use 1}"} |
