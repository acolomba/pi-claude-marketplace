Feature: Plugin output styles

  A user can choose a plugin's style or clear that choice. A plugin can force a style
  while enabled. A local marketplace supplies the styles and a scripted model records
  the prompt Pi sends.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope

  Scenario: The style list shows the chosen name and description until the user turns it off
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"demo","version":"1.0.0","outputStyles":"./styles"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "styles/voice.md" with this text:
      """
      ---
      name: Warm
      description: Friendly
      ---
      Address the reader by name.
      """
    Given the user has run "/claude:plugin install demo@fixtures"
    Given the user has run "/claude:plugin style demo:Warm"
    When the user runs "/claude:plugin style"
    Then the result has these fields:
      | kind         | usage-info                                     |
      | severity     | info                                           |
      | needs reload | false                                          |
      | usage        | Output style: demo:Warm\n  demo:Warm -- Friendly |
    When the user runs "/claude:plugin style off"
    Then the result has these fields:
      | kind         | usage-info                               |
      | severity     | info                                     |
      | needs reload | false                                    |
      | usage        | Output style: off\n  demo:Warm -- Friendly |

  Scenario: A chosen style keeps the coding instructions when its author asks
    Given the published plugin "demo" of the marketplace "fixtures" has the file "output-styles/teach.md" with this text:
      """
      ---
      keep-coding-instructions: true
      ---
      Explain each change.
      """
    Given the user has run "/claude:plugin install demo@fixtures"
    Given a config in scope user and layer local, with this text:
      """
      {"outputStyle":"demo:teach"}
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      | Done. |      |           |
    When the user prompts "Help me read this."
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
    Then the system prompt of model call 1 has these counts of the given texts:
      | text                       | count |
      | Explain each change.       | 1     |
      | You are a coding assistant | 1     |

  Scenario: Installing a plugin reports its forced output style
    Given the published plugin "demo" of the marketplace "fixtures" has the file "output-styles/short.md" with this text:
      """
      ---
      force-for-plugin: true
      ---
      Write short answers.
      """
    When the user runs "/claude:plugin install demo@fixtures"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                           | lines                                                    |
      | cascade    | info     | true         |                                                                  |                                                          |
      | diagnostic | warning  | false        | Plugin "demo" [user] installed; 1 declared component has a note. | This plugin forces output style demo:short when enabled. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |

  Scenario: A forced style replaces the coding instructions until the plugin is disabled
    Given the published plugin "demo" of the marketplace "fixtures" has the file "output-styles/short.md" with this text:
      """
      ---
      force-for-plugin: true
      ---
      Write short answers.
      """
    Given the user has run "/claude:plugin install demo@fixtures", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      | Done. |      |           |
      | Done. |      |           |
    When the user prompts "Summarize this."
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
    Then the system prompt of model call 1 has these counts of the given texts:
      | text                       | count |
      | Write short answers.       | 1     |
      | You are a coding assistant | 0     |
    When the user runs "/claude:plugin disable demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status   | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | disabled |         | user  | 1.0.0   |
    When the user prompts "Summarize this again."
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
    Then the system prompt of model call 1 has these counts of the given texts:
      | text                       | count |
      | Write short answers.       | 0     |
      | You are a coding assistant | 1     |
