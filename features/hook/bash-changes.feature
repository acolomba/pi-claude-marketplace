Feature: Hook Bash changes

  A PostToolUse hook can see which files a Bash command changed in the project.
  A scripted model calls Bash and a script records the hook input.

  Scenario: A PostToolUse hook sees the path and added line of a new file in bashEditDiff
    Given pi runs with the scripted model and the environment variable "CLAUDE_CODE_BASH_EDIT_DIFF" set to "1"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher |
      | report | PostToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the project has a git repository for the bash command
    Given the scripted model plays these steps:
      | reply | tool | arguments                            |
      |       | bash | {"command":"printf hello > new.txt"} |
      | Done. |      |                                      |
    When the user prompts "write a greeting"
    Then the bash hook reports the new file "new.txt" with the line "hello"
