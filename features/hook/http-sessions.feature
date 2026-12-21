Feature: Hook HTTP sessions

  A plugin can send its final HTTP event only after a turn.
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
        | method | path and query | headers                                                                                                                                                                   | body |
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
        | method | path and query | headers                                                                                                                                                                   | body |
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
        | method | path and query | headers                                                                                                                                                                   | body |
        | POST   | /end           | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"SessionEnd","reason":"clear"} |
