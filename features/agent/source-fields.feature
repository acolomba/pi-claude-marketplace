Feature: Agent source fields

  Agents keep their tool limits and preload the skills that their files name.
  A local marketplace and a scripted model stand in for real ones.

  Scenario: An agent whose name exceeds 256 characters takes its file name
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/review.md" with this text:
      """
      ---
      name: abcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefg
      description: Reviews files.
      tools: Read
      ---
      Review the file.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-review.md" with this text:
      """
      ---
      name: demo:review
      description: Reviews files.
      aliases: pi-claude-marketplace-demo-review
      tools: read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: review
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/review.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Review the file.
      """

  Scenario: Repair keeps an agent's tool list when lone carriage returns end its lines
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent file "review.md" with lone carriage returns between these lines:
      """
      ---
      description: Reviews: code.
      tools: Read
      ---
      Review the file.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-review.md" with this text:
      """
      ---
      name: demo:review
      description: |-
        Reviews: code.
      aliases: pi-claude-marketplace-demo-review
      tools: read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: review
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/review.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Review the file.
      """

  Scenario: An integer effort sets no named thinking level and gives no warning
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | description    | tools | effort | body             |
      | review.md | Reviews files. | Read  | 42     | Review the file. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-review.md" with this text:
      """
      ---
      name: demo:review
      description: Reviews files.
      aliases: pi-claude-marketplace-demo-review
      tools: read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      numericEffort: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: review
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/review.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-review -->
      Review the file.
      """

  Scenario: The agent preloads the 32nd skill and ignores the 33rd
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/last/SKILL.md" with this text:
      """
      ---
      description: Explains the last rule.
      ---
      Last rule.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/review.md" with this text:
      """
      ---
      description: Reviews files.
      skills: [demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, demo-skill, last, extra]
      ---
      Review the file.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/extra/SKILL.md" with this text:
      """
      ---
      description: Explains the extra rule.
      ---
      Extra rule.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       | tool     | arguments                                                  |
      |             | subagent | {"agent":"demo:review","task":"Check this.","async":false} |
      | Looks good. |          |                                                            |
      | Done.       |          |                                                            |
    When the user prompts "Ask for a review."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-review.md" of the user scope, which reads:
      """
      Review the file.

      Base directory for this skill: {agent dir}/pi-claude-marketplace/resources/skills/demo-skill

      Version 1.0.0.

      Base directory for this skill: {agent dir}/pi-claude-marketplace/resources/skills/demo-last

      Last rule.
      """
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | Ask for a review.                                                             |
      | 2    | user        | task Check this.                                                              |
      | 3    | user        | Ask for a review.                                                             |
      | 3    | assistant   | tool call subagent {"agent":"demo:review","task":"Check this.","async":false} |
      | 3    | tool result | subagent returned: Looks good.                                                |

  Scenario: An agent preloads the current skill of another plugin and skips a missing skill
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | book | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | description    | skills                                                                                                     | body             |
      | review.md | Reviews files. | book:missing, book:blank, book:book-skill, demo-skill, book:book-skill, book:second, demo:demo-skill, last | Review the file. |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/last/SKILL.md" with this text:
      """
      ---
      description: Explains the last rule.
      ---
      Last rule.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install book@fixtures --scope user"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | book | 1.1.0   |
    Given the published plugin "book" of the marketplace "fixtures" has the file "skills/blank/SKILL.md" with this text:
      """
      ---
      name: blank
      ---
      Only a fallback description.
      """
    Given the published plugin "book" of the marketplace "fixtures" has the file "skills/second/SKILL.md" with this text:
      """
      ---
      description: Explains the second rule.
      ---
      Second rule.
      """
    Given the user has run "/claude:plugin update book@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       | tool     | arguments                                                  |
      |             | subagent | {"agent":"demo:review","task":"Check this.","async":false} |
      | Looks good. |          |                                                            |
      | Done.       |          |                                                            |
    When the user prompts "Ask for a review."
    Then the agent's model call 2 has these preloaded skills and their first lines:
      | directory                                                     | first line     |
      | {agent dir}/pi-claude-marketplace/resources/skills/book-skill  | Version 1.1.0. |
      | {agent dir}/pi-claude-marketplace/resources/skills/demo-skill  | Version 1.0.0. |
      | {agent dir}/pi-claude-marketplace/resources/skills/book-second | Second rule.   |
      | {agent dir}/pi-claude-marketplace/resources/skills/demo-last   | Last rule.     |
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | Ask for a review.                                                             |
      | 2    | user        | task Check this.                                                              |
      | 3    | user        | Ask for a review.                                                             |
      | 3    | assistant   | tool call subagent {"agent":"demo:review","task":"Check this.","async":false} |
      | 3    | tool result | subagent returned: Looks good.                                                |
