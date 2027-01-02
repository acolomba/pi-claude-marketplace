Feature: Hook shells

  A plugin hook uses the user's shell settings and inherits the variables that
  Claude Code allows. A scripted model records what the hook sends to it.

  Scenario: The shell prefix receives the whole command as one argument
    Given pi runs with a scripted model that reasons and inherits these variables:
      | name | value |
      | CLAUDE_CODE_SHELL_PREFIX | printf 'wrapped: %s' |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "UserPromptSubmit": [{
            "hooks": [{"type": "command", "command": "echo 'one'; echo \"$HOME\""}]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the model receives these calls:
      | call | role | text                                                         |
      | 1    | user | say done                                                     |
      | 1    | user | UserPromptSubmit hook additional context: wrapped: echo 'one'; echo "$HOME" |

  Scenario: The environment scrub removes credentials and keeps the registry address
    Given pi runs with a scripted model that reasons and inherits these variables:
      | name | value |
      | CLAUDE_CODE_SUBPROCESS_ENV_SCRUB | 1 |
      | NPM_TOKEN | password |
      | DATABASE_URL | postgres://demo:password@database.invalid |
      | PIP_INDEX_URL | https://demo:password@packages.invalid/simple |
      | GITHUB_TOKEN | retained |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "UserPromptSubmit": [{
            "hooks": [{"type": "command", "command": "echo \"[$NPM_TOKEN] [$DATABASE_URL] [$PIP_INDEX_URL] [$GITHUB_TOKEN]\""}]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the model receives these calls:
      | call | role | text                                                         |
      | 1    | user | say done                                                     |
      | 1    | user | UserPromptSubmit hook additional context: [] [] [https://packages.invalid/simple] [retained] |

  Scenario Outline: A hook that selects powershell runs pwsh on a Unix host
    Given pi runs with a scripted model that reasons and inherits these variables:
      | name | value |
      | CLAUDE_CODE_SHELL_PREFIX | exit 1 |
      | PATH | {home}/marketplaces/fixtures/plugins/demo/bin:/usr/bin:/bin |
      | CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY | <respect> |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the executable file "bin/pwsh" with this text:
      """
      #!/bin/sh
      printf "pwsh: %s" "$*" | head -n 1
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "UserPromptSubmit": [{
            "hooks": [{"type": "command", "command": "Write-Output ${CLAUDE_PROJECT_DIR}", "shell": "powershell"}]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the model receives these calls:
      | call | role | text                                                         |
      | 1    | user | say done                                                     |
      | 1    | user | UserPromptSubmit hook additional context: pwsh: -NoProfile -NonInteractive <flags> Write-Output ${env:CLAUDE_PROJECT_DIR} |

    Examples:
      | respect | flags                            |
      | 0       | -ExecutionPolicy Bypass -Command |
      | 1       | -Command                         |

  Scenario: A PowerShell SessionStart hook receives no CLAUDE_ENV_FILE
    Given pi runs with a scripted model that reasons and inherits these variables:
      | name            | value                                                       |
      | CLAUDE_ENV_FILE | inherited.env                                               |
      | PATH            | {home}/marketplaces/fixtures/plugins/demo/bin:/usr/bin:/bin |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the executable file "bin/pwsh" with this text:
      """
      #!/bin/sh
      printf '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"pwsh: %s"}}' "${CLAUDE_ENV_FILE-unset}"
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [{
            "hooks": [{"type": "command", "command": "Write-Output $env:CLAUDE_ENV_FILE", "shell": "powershell"}]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the model receives these calls:
      | call | role | text                                              |
      | 1    | user | SessionStart hook additional context: pwsh: unset |
      | 1    | user | say done                                          |

  Scenario: A hook with no shell on Windows with Git Bash runs bash
    Given pi runs on windows with git bash for hook commands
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
            "hooks": [{"type": "command", "command": "test -n \"$BASH_VERSION\" && echo bash"}]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the model receives these calls:
      | call | role | text                                                         |
      | 1    | user | say done                                                     |
      | 1    | user | UserPromptSubmit hook additional context: bash |

  Scenario: A hook with no shell on Windows without Git Bash runs powershell
    Given pi runs on windows without git bash for hook commands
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
            "hooks": [{"type": "command", "command": "Write-Output powershell"}]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the model receives these calls:
      | call | role | text                                                         |
      | 1    | user | say done                                                     |
      | 1    | user | UserPromptSubmit hook additional context: powershell |

  Scenario Outline: A failed PreToolUse command on Windows without Git Bash blocks the tool call
    Given pi runs on windows without git bash for hook commands
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {"hooks":{"PreToolUse":[{"matcher":"Read","hooks":[{"type":"command","command":"<command>"}]}]}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      |       | read | {"path":"visible.txt"} |
      | Done. |      | |
    When the user prompts "read the file"
    Then the model receives these calls:
      | call | role | text |
      | 1 | user | read the file |
      | 2 | user | read the file |
      | 2 | assistant | tool call read {"path":"visible.txt"} |
      | 2 | tool result | read failed: PreToolUse:Read hook error: [<command>]: failed; blocking because Git Bash wasn't found, so only exit code 0 or 2 counts as this hook's <verdict> |

    Examples:
      | command           | verdict |
      | exit 1            | verdict. |
      | cmd.exe /c exit 5 | verdict. |
      | 'guard.exe'       | verdict. The hook ended with exit code 127. If its command is only quoted strings, PowerShell started no program. |
