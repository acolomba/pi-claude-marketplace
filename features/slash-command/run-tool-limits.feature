Feature: Slash command run tool limits

  A command's disallowed-tools limits last for its run, whether the user types the command or
  the model calls run_plugin_command. This includes the user's MCP servers (OWNSERVERLIMIT-01).
  A local marketplace, a scripted model and stub servers stand in for a published marketplace,
  a real model and the user's servers.

  Scenario Outline: A limit on an agent holds for a plugin whose plugin.json name has a colon
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"team:demo","version":"1.0.0"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "runner" described as "Runs tests." with this body:
      """
      Run the tests.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards the runner.
      disallowed-tools: Agent(team:demo:runner)
      ---

      Start nothing of the plugin.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool     | arguments                                                 |
      |       | subagent | {"agent":"<agent>","task":"Run the tests.","async":false} |
      | Idle. |          |                                                           |
    When the user prompts "/team:demo:guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                      |
      | user        | Start nothing of the plugin.                                                                                              |
      | assistant   | tool call subagent {"agent":"<agent>","task":"Run the tests.","async":false}                                              |
      | tool result | subagent failed: Agent type 'team:demo:runner' has been denied by permission rule 'Agent(team:demo:runner)' from command. |

    Examples:
      | agent                                  |
      | team:demo:runner                       |
      | pi-claude-marketplace-team:demo-runner |

  Scenario: A command typed or run with run_plugin_command refuses the tool it limits until its run ends
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      disallowed-tools: Write
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments                              |
      |          | write              | {"path":"notes.txt","content":"typed"} |
      | Stopped. |                    |                                        |
      |          | run_plugin_command | {"command":"demo:deploy"}              |
      |          | write              | {"path":"notes.txt","content":"run"}   |
      | Stopped. |                    |                                        |
      |          | write              | {"path":"notes.txt","content":"later"} |
      | Written. |                    |                                        |
    Given the user has prompted "/demo:deploy"
    Given the user has prompted "Deploy it."
    When the user prompts "Write the notes."
    Then the model call 7 receives these messages:
      | role        | text                                                   |
      | user        | Deploy the branch.                                     |
      | assistant   | tool call write {"path":"notes.txt","content":"typed"} |
      | tool result | write failed: Permission to use Write has been denied. |
      | assistant   | Stopped.                                               |
      | user        | Deploy it.                                             |
      | assistant   | tool call run_plugin_command {"command":"demo:deploy"} |
      | tool result | run_plugin_command returned: Deploy the branch.        |
      | assistant   | tool call write {"path":"notes.txt","content":"run"}   |
      | tool result | write failed: Permission to use Write has been denied. |
      | assistant   | Stopped.                                               |
      | user        | Write the notes.                                       |
      | assistant   | tool call write {"path":"notes.txt","content":"later"} |
      | tool result | write returned: Successfully wrote to notes.txt        |

  Scenario: A command that limits every tool with a bare * has each call of its run refused (D-RG17-09)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards the notes.
      disallowed-tools: *
      ---

      Touch nothing.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool                       | arguments              |
      |       | read                       | {"path":"notes.txt"}   |
      |       | bash                       | {"command":"echo one"} |
      |       | pi_claude_marketplace_list | {}                     |
      | Kept. |                            |                        |
    When the user prompts "/demo:guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                             |
      | user        | Touch nothing.                                                                                   |
      | assistant   | tool call read {"path":"notes.txt"}                                                              |
      | tool result | read failed: Permission to use Read has been denied.                                             |
      | assistant   | tool call bash {"command":"echo one"}                                                            |
      | tool result | bash failed: Permission to use Bash has been denied.                                             |
      | assistant   | tool call pi_claude_marketplace_list {}                                                          |
      | tool result | pi_claude_marketplace_list failed: Permission to use pi_claude_marketplace_list has been denied. |

  Scenario: A command whose bare * has a comment on the next line has each call of its run refused (D-RG17-09)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards the notes.
      disallowed-tools: *
        # every tool
      ---

      Touch nothing.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool                       | arguments              |
      |       | read                       | {"path":"notes.txt"}   |
      |       | bash                       | {"command":"echo one"} |
      |       | pi_claude_marketplace_list | {}                     |
      | Kept. |                            |                        |
    When the user prompts "/demo:guard"
    Then the model call 4 receives these messages:
      | role        | text                                                                                             |
      | user        | Touch nothing.                                                                                   |
      | assistant   | tool call read {"path":"notes.txt"}                                                              |
      | tool result | read failed: Permission to use Read has been denied.                                             |
      | assistant   | tool call bash {"command":"echo one"}                                                            |
      | tool result | bash failed: Permission to use Bash has been denied.                                             |
      | assistant   | tool call pi_claude_marketplace_list {}                                                          |
      | tool result | pi_claude_marketplace_list failed: Permission to use pi_claude_marketplace_list has been denied. |

  Scenario: A command keeps its limit on every tool, whatever the option in its argument hint holds (D-PO2-06)
    Given pi runs with the scripted model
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
          "mode": {
            "type": "string", "title": "Mode", "description": "The mode.",
            "default": "a\ndisallowed-tools: Foo"
          }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards the notes.
      disallowed-tools: "*"
      argument-hint: ${user_config.mode}
      ---

      Touch nothing.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments            |
      |       | read | {"path":"notes.txt"} |
      | Kept. |      |                      |
    When the user prompts "/demo:guard"
    Then the model call 2 receives these messages:
      | role        | text                                                 |
      | user        | Touch nothing.                                       |
      | assistant   | tool call read {"path":"notes.txt"}                  |
      | tool result | read failed: Permission to use Read has been denied. |

  Scenario: A command whose limits name an option limits no folder (D-PO2-06)
    Given pi runs with the scripted model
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
          "folder": {
            "type": "string",
            "title": "Folder",
            "description": "The folder to keep.",
            "default": "docs #1"
          }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards a folder.
      disallowed-tools: Edit(${user_config.folder}/**), Write(${user_config.folder}/**)
      ---

      Leave the folder as it is.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                |
      |       | write | {"path":"docs #1/a.txt","content":"new"} |
      |       | write | {"path":"notes.txt","content":"new"}     |
      | Kept. |       |                                          |
    When the user prompts "/demo:guard"
    Then the model call 3 receives these messages:
      | role        | text                                                     |
      | user        | Leave the folder as it is.                               |
      | assistant   | tool call write {"path":"docs #1/a.txt","content":"new"} |
      | tool result | write returned: Successfully wrote to docs #1/a.txt      |
      | assistant   | tool call write {"path":"notes.txt","content":"new"}     |
      | tool result | write returned: Successfully wrote to notes.txt          |

  Scenario: A command whose Read rule names a file has a write of that file refused
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards a file.
      disallowed-tools: Read(./a.txt)
      ---

      Leave a.txt alone.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                            |
      |       | write | {"path":"a.txt","content":"changed"} |
      |       | write | {"path":"b.txt","content":"changed"} |
      | Kept. |       |                                      |
    When the user prompts "/demo:guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                 |
      | user        | Leave a.txt alone.                                                                                   |
      | assistant   | tool call write {"path":"a.txt","content":"changed"}                                                 |
      | tool result | write failed: File is covered by a Read deny rule in your permission settings and cannot be written. |
      | assistant   | tool call write {"path":"b.txt","content":"changed"}                                                 |
      | tool result | write returned: Successfully wrote to b.txt                                                          |

  Scenario: A command whose limit is a YAML alias of its argument hint refuses the plugin command that the hint names (D-RG17-09)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards the branch.
      argument-hint: !!str &rule Skill(demo:lint)
      disallowed-tools: *rule
      ---

      Leave the branch as it is.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "lint" with this command file:
      """
      ---
      description: Lints the branch.
      ---

      Lint the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool               | arguments               |
      |       | run_plugin_command | {"command":"demo:lint"} |
      | Kept. |                    |                         |
    When the user prompts "/demo:guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                   |
      | user        | Leave the branch as it is.                                             |
      | assistant   | tool call run_plugin_command {"command":"demo:lint"}                   |
      | tool result | run_plugin_command failed: Skill execution blocked by permission rules |
  Scenario: A limit on a skill holds for a plugin whose plugin.json name has a colon
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "team:demo", "version": "1.0.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews the draft." with this body:
      """
      Review the draft.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" described as "Deploys the build." with this body:
      """
      Deploy the build.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Deploys the branch.
      disallowed-tools: Skill(review), Skill(deploy)
      ---

      Start nothing of the plugin.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments                                                                                     |
      |          | read               | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/team-demo-review/SKILL.md"} |
      |          | run_plugin_command | {"command":"team:demo:deploy"}                                                                |
      | Stopped. |                    |                                                                                               |
    When the user prompts "/team:demo:guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                         |
      | user        | Start nothing of the plugin.                                                                                 |
      | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/team-demo-review/SKILL.md"} |
      | tool result | read failed: Skill execution blocked by permission rules                                                     |
      | assistant   | tool call run_plugin_command {"command":"team:demo:deploy"}                                                  |
      | tool result | run_plugin_command failed: Skill execution blocked by permission rules                                       |

  Scenario: A command whose two limits name a project folder with a # refuses a write into it (D-RG17-09)
    Given pi runs in the project subdirectory "docs #1" with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards the project folder.
      disallowed-tools: Edit(/${CLAUDE_PROJECT_DIR}/**), Write(/${CLAUDE_PROJECT_DIR}/**)
      ---

      Leave the folder as it is.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                               |
      |       | write | {"path":"a.txt","content":"new"}        |
      |       | write | {"path":"../notes.txt","content":"new"} |
      | Kept. |       |                                         |
    When the user prompts "/demo:guard"
    Then the model call 3 receives these messages:
      | role        | text                                                                             |
      | user        | Leave the folder as it is.                                                       |
      | assistant   | tool call write {"path":"a.txt","content":"new"}                                 |
      | tool result | write failed: File is in a directory that is denied by your permission settings. |
      | assistant   | tool call write {"path":"../notes.txt","content":"new"}                          |
      | tool result | write returned: Successfully wrote to ../notes.txt                               |

  @adapter-only
  Scenario Outline: A command refuses the user's MCP server through its namespace proxy
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "guard" with this command file:
      """
      ---
      description: Guards the stub.
      disallowed-tools: <rule>
      ---

      Leave the stub alone.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has configured the hooks' stub mcp server "<server>" in the mcp-adapter.json file of the user scope
    Given the user has configured the hooks' stub mcp server "spare" in the mcp-adapter.json file of the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "<server>" of the plugin "user"
    Given pi-mcp-adapter has listed the hooks' stub mcp server "spare" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool       | arguments                              |
      |       | mcp__<server>   | {"tool":"echo","args":{"text":"ping"}} |
      |       | mcp__spare | {"tool":"echo","args":{"text":"ping"}} |
      | Done. |            |                                        |
    When the user prompts "/demo:guard"
    Then the model call 3 receives these messages:
      | role        | text                                                        |
      | user        | Leave the stub alone.                                       |
      | assistant   | tool call mcp__<server> {"tool":"echo","args":{"text":"ping"}}   |
      | tool result | mcp__<server> failed: Error: No such tool available: echo        |
      | assistant   | tool call mcp__spare {"tool":"echo","args":{"text":"ping"}} |
      | tool result | mcp__spare returned: echo:ping                              |
    Then the hooks' stub mcp server "<server>" of the plugin "user" has received no tool call
    Then the hooks' stub mcp server "spare" of the plugin "user" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"ping"} |

    Examples:
      | server     | rule                  |
      | srv        | mcp__srv__*           |
      | srv__files | mcp__srv__files__echo |

  Scenario: A command limits later calls in the same model message and leaves earlier calls alone
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      disallowed-tools: Write
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model requests these tools in one message and then replies "Done.":
      | tool               | arguments                           |
      | write              | {"path":"before","content":"first"} |
      | run_plugin_command | {"command":"demo:deploy"}           |
      | write              | {"path":"after","content":"last"}   |
    When the user prompts "Deploy it."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                           |
      | user        | Deploy it.                                                                                                                                                     |
      | assistant   | tool call write {"path":"before","content":"first"}\ntool call run_plugin_command {"command":"demo:deploy"}\ntool call write {"path":"after","content":"last"} |
      | tool result | write returned: Successfully wrote to before                                                                                                                   |
      | tool result | run_plugin_command returned: Deploy the branch.                                                                                                                |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                         |
    Then the project has no file "after"
