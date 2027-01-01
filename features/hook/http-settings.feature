Feature: Hook HTTP settings

  A config file can list the URLs and header variables that HTTP hooks can use.
  A local server records requests from installed hooks and denies Bash calls.

  Scenario Outline: A wrong HTTP list type makes the config invalid
    Given a config in scope project and layer local, with this text:
      """
      { "<key>": <value> }
      """
    When the user runs "/claude:plugin autoapply on --scope project --local"
    Then the result has these fields:
      | kind           | cascade                      |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reconcile pending            |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name          | marketplace scope | marketplace status | marketplace reasons | id                                                  | name                      | status | reasons          | scope   | cause chain                        | cause truncated | leaks | rollback partial |
      | claude-plugins.local.json | project           | failed             | invalid manifest    | claude-plugins.local.json@claude-plugins.local.json | claude-plugins.local.json | failed | invalid manifest | project | schema validation failed: <detail> | false           |       |                  |
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { "<key>": <value> }
      """

    Examples:
      | key                    | value        | detail                                 |
      | allowedHttpHookUrls    | null         | /allowedHttpHookUrls: must be array    |
      | httpHookAllowedEnvVars | "TOKEN"      | /httpHookAllowedEnvVars: must be array |
      | httpHookAllowedEnvVars | ["TOKEN", 1] | 1: must be string                      |

  Rule: Pi reads the user's and trusted project's lists before each request

    Background:
      Given the http hook server denies tool calls at "/Check?q=yes" with "Blocked by the hook"
      Given the marketplace "fixtures" is published as a dir source
      Given the marketplace "fixtures" offers these plugins:
        | name | version |
        | demo | 1.0.0   |
      Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
        | name  | event      | matcher | type | url                            |
        | check | PreToolUse | Bash    | http | {http hook server}/Check?q=yes |

    Scenario: An empty HTTP allowlist refuses every hook
      Given pi runs with the scripted model
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given a config in scope user and layer local, with this text:
        """
        {"allowedHttpHookUrls":[]}
        """
      When the user prompts "create the file"
      Then the user sees this http hook refusal:
        """
        PreToolUse:Bash hook error: HTTP hook blocked: {http hook server}/Check does not match any pattern in allowedHttpHookUrls
        """
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests

    Scenario Outline: A trusted project can add an HTTP destination
      Given pi runs with the scripted model
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given the user scope's local config lists the http hook pattern "<user local>"
      Given the project scope's base config lists the http hook pattern "<project base>"
      Given the project scope's local config lists the http hook pattern "<project local>"
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                            |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker"},"tool_use_id":"{tool use 1}"} |

      Examples:
        | user local                   | project base                 | project local                |
        | {http hook server}/elsewhere | {http hook server}/Ch*?q=yes | {http hook server}/other     |
        | {http hook server}/elsewhere | {http hook server}/other     | {http hook server}/Ch*?q=yes |
        | {http hook server}/Ch*?q=yes | {http hook server}/other     | {http hook server}/elsewhere |

    Scenario: An untrusted project cannot widen a user's HTTP allowlist
      Given pi runs with the scripted model in a project the user marked "do not trust"
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given the user scope's local config lists the http hook pattern "{http hook server}/elsewhere"
      Given the project scope's base config lists the http hook pattern "{http hook server}/Ch*?q=yes"
      Given the project scope's local config lists the http hook pattern "{http hook server}/other"
      When the user prompts "create the file"
      Then the user sees this http hook refusal:
        """
        PreToolUse:Bash hook error: HTTP hook blocked: {http hook server}/Check does not match any pattern in allowedHttpHookUrls
        """
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests

    Scenario: A broken link to a policy file stops HTTP hooks
      Given pi runs with the scripted model
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the user's local config links to a missing file
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the user sees this http hook refusal:
        """
        PreToolUse:Bash hook error: HTTP hook blocked: cannot read user claude-plugins.local.json
        """
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests

    Scenario: An unreadable HTTP setting stops the next request
      Given pi runs with the scripted model
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch first"}  |
        | Done. |      |                            |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given the user has prompted "make the first file"
      Given a config in scope project and layer local, with this text:
        """
        {"allowedHttpHookUrls":
        """
      When the user prompts "create the file"
      Then the hooks show the user these messages:
        | severity | text                                                                                         |
        | error    | PreToolUse:Bash hook error: HTTP hook blocked: cannot read project claude-plugins.local.json |
      Then the project has no file "first"
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                           |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch first"},"tool_use_id":"{tool use 1}"} |

    Scenario: A repaired allowlist applies without reload
      Given pi runs with the scripted model
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch first"}  |
        | Done. |      |                            |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given a config in scope project and layer local, with this text:
        """
        {"allowedHttpHookUrls":
        """
      Given the user has prompted "make the first file"
      Given the project scope's local config lists the http hook pattern "{http hook server}/Check?q=yes"
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the project file "first" has the text "" after a tool hook
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                            |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker"},"tool_use_id":"{tool use 1}"} |

    Scenario Outline: An HTTP URL must match the whole allowed pattern
      Given pi runs with the scripted model
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given the user scope's base config lists the http hook pattern "<pattern>"
      When the user prompts "create the file"
      Then the user sees this http hook refusal:
        """
        PreToolUse:Bash hook error: HTTP hook blocked: {http hook server}/Check does not match any pattern in allowedHttpHookUrls
        """
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests

      Examples:
        | pattern                        |
        | {http hook server}/check?q=yes |
        | {http hook server}/Check       |
        | {http hook server}/Check?q=no  |
        | */Check?q=ye                   |

  Rule: A pattern matches the normalized request URL

    Background:
      Given the http hook server denies tool calls at "/Check?q=yes" with "Blocked by the hook"
      Given the marketplace "fixtures" is published as a dir source
      Given the marketplace "fixtures" offers these plugins:
        | name | version |
        | demo | 1.0.0   |

    Scenario: The hook matches a mixed-case host and a path without dot segments
      Given pi runs with the scripted model
      Given the published plugin "demo" of the marketplace "fixtures" has these http hooks on localhost:
        | name  | event      | matcher | type | url                                   | headers              |
        | check | PreToolUse | Bash    | http | {http hook server}/old/../Check?q=yes | {"Host":"localhost"} |
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the user scope's local config lists the http hook pattern "HTTP://LocalHost:*/Check?q=yes"
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                            |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"host":["localhost"],"content-length":["{body bytes}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker"},"tool_use_id":"{tool use 1}"} |

  Rule: HTTP hooks protect direct connections and sensitive request data

    Background:
      Given the http hook server denies tool calls at "/Check?q=yes" with "Blocked by the hook"
      Given the marketplace "fixtures" is published as a dir source
      Given the marketplace "fixtures" offers these plugins:
        | name | version |
        | demo | 1.0.0   |

    Scenario: Pi refuses port zero before it checks the headers even when the URL matches exactly
      Given pi runs with the scripted model
      Given the published plugin "demo" of the marketplace "fixtures" checks bash on port zero with an invalid header
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the user scope's local config lists the http hook pattern "http://127.0.0.1:0/"
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the user sees this http hook refusal:
        """
        PreToolUse:Bash hook error: HTTP hook blocked: port 0 is not a valid destination
        """
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests

    Scenario: A link-local metadata address is refused before a request
      Given pi runs with the scripted model and refuses all nonlocal requests without a proxy
      Given the published plugin "demo" of the marketplace "fixtures" checks bash at the metadata address "169.254.169.254"
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the user scope's local config lists the http hook pattern "*"
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given the nonlocal request guard is active
      When the user prompts "create the file"
      Then pi attempts no nonlocal requests
      Then the hooks show the user these messages:
        | severity | text                                                                                                                                                         |
        | error    | PreToolUse:Bash hook error: HTTP hook blocked: 169.254.169.254 is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server. |
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests

    Scenario: A loopback hook bypasses the configured proxy
      Given pi runs with the scripted model and uses the http hook server as a rejecting proxy
      Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
        | name  | event      | matcher | type | url                            |
        | check | PreToolUse | Bash    | http | {http hook server}/Check?q=yes |
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                            |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker"},"tool_use_id":"{tool use 1}"} |

    Scenario: Only variables allowed by the hook and the config fill HTTP headers
      Given pi runs with a scripted model that reasons and inherits these variables:
        | name | value       |
        | A    | alpha       |
        | B    | beta        |
        | C    | config-only |
        | D    | hook-only   |
      Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
        | name  | event      | matcher | type | url                            | headers                                                                                            | allowed env vars        |
        | check | PreToolUse | Bash    | http | {http hook server}/Check?q=yes | {"X-Mix":"pre-$A-${B}-post","X-Slash":"\\\\$A","X-Gaps":"$C:$D:$MISSING","X-Lines":"one\\r\\ntwo"} | ["A","B","D","MISSING"] |
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given a config in scope user and layer local, with this text:
        """
        {"httpHookAllowedEnvVars":["A","C","MISSING"]}
        """
      Given a config in scope project and layer base, with this text:
        """
        {"httpHookAllowedEnvVars":["B"]}
        """
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                                                                                                                | body                                                                                                                                                                                                                        |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"x-mix":["pre-alpha-beta-post"],"x-slash":["\\\\alpha"],"x-gaps":["::"],"x-lines":["onetwo"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker"},"tool_use_id":"{tool use 1}","effort":{"level":"medium"}} |
      Then the http hook turn reveals none of these values:
        | value       |
        | config-only |
        | hook-only   |

    Scenario: Credential names stay empty even when the hook lists them
      Given pi runs with a scripted model that reasons and inherits these variables:
        | name                       | value              |
        | ANTHROPIC_API_KEY          | fixture-anthropic  |
        | ANTHROPIC_OAUTH_TOKEN      | fixture-login      |
        | AWS_SECRET_ACCESS_KEY      | fixture-aws        |
        | CARGO_REGISTRIES_FOO_TOKEN | fixture-cargo      |
        | MY_SECRET                  | explicitly-allowed |
      Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
        | name  | event      | matcher | type | url                            | headers                                                                                                                                                                 | allowed env vars                                                                                               |
        | check | PreToolUse | Bash    | http | {http hook server}/Check?q=yes | {"X-Key":"$ANTHROPIC_API_KEY","X-Login":"$ANTHROPIC_OAUTH_TOKEN","X-Cloud":"$AWS_SECRET_ACCESS_KEY","X-Registry":"$CARGO_REGISTRIES_FOO_TOKEN","X-Custom":"$MY_SECRET"} | ["ANTHROPIC_API_KEY","ANTHROPIC_OAUTH_TOKEN","AWS_SECRET_ACCESS_KEY","CARGO_REGISTRIES_FOO_TOKEN","MY_SECRET"] |
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                                                                                                                  | body                                                                                                                                                                                                                        |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"x-key":[""],"x-login":[""],"x-cloud":[""],"x-registry":[""],"x-custom":["explicitly-allowed"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker"},"tool_use_id":"{tool use 1}","effort":{"level":"medium"}} |
      Then the http hook turn reveals none of these values:
        | value              |
        | fixture-anthropic  |
        | fixture-login      |
        | fixture-aws        |
        | fixture-cargo      |
        | explicitly-allowed |

    Scenario: The option of another plugin stays empty even when the hook lists its variable (D-PO1-05)
      Given pi runs with the scripted model
      Given the marketplace "extras" is published as a dir source
      Given the marketplace "extras" offers these plugins:
        | name  | version |
        | other | 1.0.0   |
      Given the published plugin "other" of the marketplace "extras" has the file ".claude-plugin/plugin.json" with this text:
        """
        {
          "name": "other",
          "version": "1.0.0",
          "userConfig": {
            "word": { "type": "string", "title": "Word", "description": "The word.", "default": "of-other" }
          }
        }
        """
      Given the marketplace "extras" is added to the user scope
      Given the user has run "/claude:plugin install other@extras --scope user"
      Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
        | name  | event      | matcher | type | url                            | headers                                                       | allowed env vars                                  |
        | check | PreToolUse | Bash    | http | {http hook server}/Check?q=yes | {"X-Word":"[$PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152]"} | ["PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152"] |
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                                   | body                                                                                                                                                                                            |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"x-word":["[]"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker"},"tool_use_id":"{tool use 1}"} |
      Then the http hook turn reveals none of these values:
        | value    |
        | of-other |

    Scenario: A hook cannot override its request length
      Given pi runs with the scripted model
      Given the published plugin "demo" of the marketplace "fixtures" has these http hooks with user "fixture" and password "private":
        | name  | event      | matcher | type | url                            | headers                                                                                                    |
        | check | PreToolUse | Bash    | http | {http hook server}/Check?q=yes | {"Content-Type":"text/plain","User-Agent":"local-hook","Content-Length":"1","Transfer-Encoding":"chunked"} |
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the scripted model plays these steps:
        | reply | tool | arguments                         |
        |       | bash | {"command":"touch marker # café"} |
        | Done. |      |                                   |
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                                                                                                        | body                                                                                                                                                                                                   |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["text/plain"],"user-agent":["local-hook"],"content-length":["{body bytes}"],"host":["{http hook host}"],"authorization":["Basic Zml4dHVyZTpwcml2YXRl"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker # café"},"tool_use_id":"{tool use 1}"} |

    Scenario: A refusal hides credentials after an extra slash in the URL
      Given pi runs with the scripted model
      Given the published plugin "demo" of the marketplace "fixtures" checks bash with an extra slash before the credentials "fixture:private"
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the user scope's local config lists the http hook pattern "{http hook server}/other"
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the user sees this http hook refusal:
        """
        PreToolUse:Bash hook error: HTTP hook blocked: {http hook server}/Check does not match any pattern in allowedHttpHookUrls
        """
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests
      Then the http hook turn reveals none of these values:
        | value    |
        | fixture: |
        | private  |

    Scenario: A refusal shows the path and hides the credentials, query, fragment and headers
      Given pi runs with the scripted model
      Given the published plugin "demo" of the marketplace "fixtures" has these http hooks with user "fixture" and password "private":
        | name  | event      | matcher | type | url                                                     | headers                       |
        | check | PreToolUse | Bash    | http | {http hook server}/Check?q=query-canary#fragment-canary | {"X-Private":"header-canary"} |
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the user scope's local config lists the http hook pattern "{http hook server}/other"
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      When the user prompts "create the file"
      Then the user sees this http hook refusal:
        """
        PreToolUse:Bash hook error: HTTP hook blocked: {http hook server}/Check does not match any pattern in allowedHttpHookUrls
        """
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests
      Then the http hook turn reveals none of these values:
        | value                |
        | fixture:private      |
        | private@             |
        | query-canary         |
        | fragment-canary      |
        | header-canary        |
        | Zml4dHVyZTpwcml2YXRl |

    Scenario: A private IP literal can receive an HTTP hook without a name lookup
      Given pi runs with the scripted model and a local stand-in for private http destinations
      Given the published plugin "demo" of the marketplace "fixtures" checks bash at the private destination "10.0.0.5"
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the user scope's local config lists the http hook pattern "*"
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given the local stand-in for private http destinations is active
      When the user prompts "create the file"
      Then the hooks show the user no messages
      Then the project has no file "marker"
      Then the private http stand-in records only "redirect 10.0.0.5 to loopback"
      Then the http hook server has received these requests:
        | method | path and query | headers                                                                                                                                                           | body                                                                                                                                                                                            |
        | POST   | /Check?q=yes   | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["10.0.0.5"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch marker"},"tool_use_id":"{tool use 1}"} |

    Scenario: A name resolving to a private IP is refused before a connection
      Given pi runs with the scripted model and a local stand-in for private http destinations
      Given the published plugin "demo" of the marketplace "fixtures" checks bash at the private destination "private.test"
      Given the marketplace "fixtures" is added to the user scope
      Given the user has run "/claude:plugin install demo@fixtures --scope user"
      Given the user has reloaded pi
      Given the user scope's local config lists the http hook pattern "*"
      Given the scripted model plays these steps:
        | reply | tool | arguments                  |
        |       | bash | {"command":"touch marker"} |
        | Done. |      |                            |
      Given the local stand-in for private http destinations is active
      When the user prompts "create the file"
      Then the hooks show the user these messages:
        | severity | text                                                                                                                                                               |
        | error    | PreToolUse:Bash hook error: HTTP hook blocked: private.test resolves to 10.0.0.5 (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev. |
      Then the project file "marker" has the text "" after a tool hook
      Then the http hook server has received no requests
      Then the private http stand-in records only "resolve private.test to 10.0.0.5"
