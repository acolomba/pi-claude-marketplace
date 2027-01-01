Feature: Hook session input

  A plugin correlates its hook runs and reads the conversation during a prompt.
  A scripted model calls Bash and a local plugin records the event inputs.

  Scenario: Tool and stop hooks share one prompt, scratchpad and translated conversation
    Given pi runs with a scripted model that maps minimal thinking to low effort in a saved session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event            | matcher |
      | prompt | UserPromptSubmit |         |
      | pre    | PreToolUse       | Bash    |
      | post   | PostToolUse      | Bash    |
      | stop   | Stop             |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the user has switched the model to "mapped" and waited for 0 hook runs
    Given the user has set the thinking level "minimal"
    Given the scripted model plays these steps:
      | reply | tool | arguments               |
      |       | bash | {"command": "echo one"} |
      | Done. |      |                         |
    When the user prompts "run one echo"
    Then the hooks share prompt_id and scratchpad_dir and the tool and stop hooks receive context_window and low effort

  Scenario: A prompt with --no-session keeps the hook transcript and scratchpad off disk
    Given pi runs with a scripted model that maps minimal thinking to low effort in a memory-only session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event            | matcher |
      | prompt | UserPromptSubmit |         |
      | pre    | PreToolUse       | Bash    |
      | post   | PostToolUse      | Bash    |
      | stop   | Stop             |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the user has switched the model to "mapped" and waited for 0 hook runs
    Given the user has set the thinking level "minimal"
    Given the scripted model plays these steps:
      | reply | tool | arguments               |
      |       | bash | {"command": "echo one"} |
      | Done. |      |                         |
    When the user prompts "run one echo"
    Then the hooks share prompt_id and keep low effort without writing a transcript or scratchpad
