Feature: Agent limits

  The same installed agent gets two turns in each launch mode.
  A local provider keeps asking for a tool so a third call would be visible.

  Scenario: An agent stops after two turns in the foreground and background and a fork reports partial work
    When pi-subagents runs an agent with "maxTurns" set to 2 in both modes and a waiting fork
    Then the child model receives these numbers of calls and the fork reports its limit:
      | start      | calls |
      | foreground | 2     |
      | background | 2     |
      | fork       | 2     |

  Scenario: An agent keeps its compaction window and prompt cache lifetime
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
      autoCompactWindow: 100000
      experimental:
        cacheTtl: 1h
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
      autoCompactWindow: 100000
      cacheTtl: 1h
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

  Scenario: Only the child with autoCompactWindow and cacheTtl set compacts early and extends its cache
    When two agents run the same long task with and without child limits
    Then the local messages provider observes these child requests:
      | agent   | first cache lifetime | compaction |
      | control | default              | no         |
      | limited | 1h                   | yes        |
