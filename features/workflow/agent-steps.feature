Feature: Workflow agent steps

  An agent step of a workflow runs with the plugin agent its agentType names, returns the
  object its schema asks for, and runs in a git worktree of the project when it asks for
  isolation. A scripted model and a local marketplace stand in.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: A workflow step runs on a plugin agent whose source model is inherit
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description       | model   | body                       |
      | helper.md | helper | Answers the task. | inherit | Answer as the helper does. |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/ask.js" with this text:
      """
      export const meta = {name:"ask",description:"Asks the helper."};

      return await agent("Answer the task.", {agentType:"demo:helper"});
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       | tool | arguments |
      | The answer. |      |           |
    When the user runs the workflow command "/demo:ask", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "The answer."
    Then the model receives these calls:
      | call | role | text                                                                  |
      | 1    | user | Answer as the helper does.\n\nTask label: agent 1\n\nAnswer the task. |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |

  Scenario: A workflow step that names a plugin agent runs on the model of that agent
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description       | model | body                       |
      | helper.md | helper | Answers the task. | haiku | Answer as the helper does. |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/ask.js" with this text:
      """
      export const meta = {name:"ask",description:"Asks the helper."};

      return await agent("Answer the task.", {agentType:"demo:helper"});
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       | tool | arguments |
      | The answer. |      |           |
    When the user runs the workflow command "/demo:ask", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "The answer."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |

  Scenario: A workflow step on a plugin agent whose quoted description holds a colon runs on the agent's body
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/reader.md" with this text:
      """
      ---
      name: reader
      description: "Reviews: code."
      ---

      Read the files you are given.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/scan.js" with this text:
      """
      export const meta = {name:"scan",description:"Scans with the reader."};

      return await agent("Scan the files.", {agentType:"demo:reader"});
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply           | tool | arguments |
      | The files pass. |      |           |
    When the user runs the workflow command "/demo:scan", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "The files pass."
    Then the model receives these calls:
      | call | role | text                                                                    |
      | 1    | user | Read the files you are given.\n\nTask label: agent 1\n\nScan the files. |

  Scenario: A workflow step on a plugin agent whose tools list holds a stray quote runs on the agent's body
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/reader.md" with this text:
      """
      ---
      name: reader
      description: Reviews code.
      tools: Read, 'Bash
      ---

      Read the files you are given.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/scan.js" with this text:
      """
      export const meta = {name:"scan",description:"Scans with the reader."};

      return await agent("Scan the files.", {agentType:"demo:reader"});
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply           | tool | arguments |
      | The files pass. |      |           |
    When the user runs the workflow command "/demo:scan", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "The files pass."
    Then the model receives these calls:
      | call | role | text                                                                    |
      | 1    | user | Read the files you are given.\n\nTask label: agent 1\n\nScan the files. |

  Scenario: A workflow step that asks for worktree isolation runs in a git worktree of the project, which the engine keeps where Claude Code removes an unchanged one
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the project is a git repository with one commit
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/iso.js" with this text:
      """
      export const meta = {name:"iso",description:"Checks a worktree step."};

      const first = await agent("Check the folder.", {isolation:"worktree"});
      const second = await agent("Count the worktrees.");
      return first + " " + second;
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool | arguments                                                                                                                                    |
      |          | bash | {"command": "if [ $(git rev-parse --git-dir) = $(git rev-parse --git-common-dir) ]; then echo main worktree; else echo linked worktree; fi"} |
      | Checked. |      |                                                                                                                                              |
      |          | bash | {"command": "echo worktrees $(git worktree list \| wc -l) branches $(git branch \| wc -l)"}                                                  |
      | Counted. |      |                                                                                                                                              |
    When the user runs the workflow command "/demo:iso", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "Checked. Counted."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                       |
      | 1    | user        | Requested isolation: worktree\n\nTask label: agent 1\n\nCheck the folder.                                                                                  |
      | 2    | user        | Requested isolation: worktree\n\nTask label: agent 1\n\nCheck the folder.                                                                                  |
      | 2    | assistant   | tool call bash {"command":"if [ $(git rev-parse --git-dir) = $(git rev-parse --git-common-dir) ]; then echo main worktree; else echo linked worktree; fi"} |
      | 2    | tool result | bash returned: linked worktree\n                                                                                                                           |
      | 3    | user        | Task label: agent 2\n\nCount the worktrees.                                                                                                                |
      | 4    | user        | Task label: agent 2\n\nCount the worktrees.                                                                                                                |
      | 4    | assistant   | tool call bash {"command":"echo worktrees $(git worktree list \| wc -l) branches $(git branch \| wc -l)"}                                                  |
      | 4    | tool result | bash returned: worktrees 2 branches 2\n                                                                                                                    |

  Scenario: A workflow step with a schema returns the object its subagent reports
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/judge.js" with this text:
      """
      export const meta = {name:"judge",description:"Judges the change."};

      const verdict = await agent("Judge the change.", {schema:{type:"object",properties:{verdict:{type:"string"}},required:["verdict"]}});
      return "verdict=" + verdict.verdict + " type=" + typeof verdict;
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool              | arguments          |
      |       | structured_output | {"verdict":"pass"} |
    When the user runs the workflow command "/demo:judge", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "verdict=pass type=object"
    Then the workflow engine shows these notices:
      | notice              |
      | started /demo:judge |

  Scenario: A workflow's agents run under the phase and the label that the script gives them
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/review.js" with this text:
      """
      export const meta = {name:"review",description:"Reviews in phases.",phases:[{title:"Read",detail:"Reads the files."},{title:"Judge"},{title:"Report"}]};

      await agent("Read the files.");
      phase("Judge");
      await agent("Judge the change.", {label:"judge one"});
      return await agent("Write the report.", {phase:"Report"});
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool | arguments |
      | Read.     |      |           |
      | Judged.   |      |           |
      | Reported. |      |           |
    When the user runs the workflow command "/demo:review", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "Reported."
    Then the model receives these calls:
      | call | role | text                                                                      |
      | 1    | user | Workflow phase: Read\n\nTask label: Read agent 1\n\nRead the files.       |
      | 2    | user | Workflow phase: Judge\n\nTask label: judge one\n\nJudge the change.       |
      | 3    | user | Workflow phase: Report\n\nTask label: Report agent 3\n\nWrite the report. |
    Then the progress of the workflow run lists these agents:
      | phase  | label          |
      | Read   | Read agent 1   |
      | Judge  | judge one      |
      | Report | Report agent 3 |

  Scenario: A workflow's agent runs on the model of its phase, or on the model that its own call names
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/route.js" with this text:
      """
      export const meta = {name:"route",description:"Runs on two models.",phases:[{title:"Read"},{title:"Judge",model:"haiku"}]};

      await agent("Read the files.");
      await agent("Read them again.", {model:"haiku"});
      phase("Judge");
      return await agent("Judge the change.");
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       | tool | arguments |
      | Read.       |      |           |
      | Read again. |      |           |
      | Judged.     |      |           |
    When the user runs the workflow command "/demo:route", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "Judged."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/claude-haiku-5-5 |

  Scenario: A workflow step that names a Claude family runs on the session's model when no provider has a key for that family
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/route.js" with this text:
      """
      export const meta = {name:"route",description:"Names a family."};

      return await agent("Read the files.", {model:"haiku"});
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      | Read. |      |           |
    When the user runs the workflow command "/demo:route", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "Read."
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |

  Scenario: A workflow step that names a Claude family runs on the real model of a session on a model of the plugin agents when no provider has a key for that family
    Given pi runs with the scripted model, the extra model "claude-opus-5-6", and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/route.js" with this text:
      """
      export const meta = {name:"route",description:"Names a family."};

      return await agent("Read the files.", {model:"haiku"});
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the user has switched the model to "claude-plugins/opus"
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      | Read. |      |           |
    When the user runs the workflow command "/demo:route", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "Read."
    Then the model calls run on these models:
      | call | model                |
      | 1    | faux/claude-opus-5-6 |

  Scenario: A workflow's agent that fails gives its script null
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/fragile.js" with this text:
      """
      export const meta = {name:"fragile",description:"Goes on after a failed agent."};

      const first = await agent("Check the first part.");
      const second = await agent("Check the second part.");
      return "first: " + first + ", second: " + second;
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool | arguments | error      |
      |          |      |           | No answer. |
      | Checked. |      |           |            |
    When the user runs the workflow command "/demo:fragile", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "first: null, second: Checked."
    Then the workflow engine shows these notices:
      | notice                |
      | started /demo:fragile |

  Scenario: The record of a workflow run keeps the lines that its script logs
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/notes.js" with this text:
      """
      export const meta = {name:"notes",description:"Logs its steps."};

      log("log: the scan began");
      console.log("console.log: one file read");
      console.info("console.info: two files read");
      console.warn("console.warn: one file skipped");
      console.error("console.error: one file broken");
      return await agent("Read the record.");
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                  |
      |       | bash | {"command":"cat $(find $PI_CODING_AGENT_DIR/workflows -name '*.log') \| cut -d ' ' -f 2-"} |
      | Read. |      |                                                                                            |
    When the user runs the workflow command "/demo:notes", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "Read."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                             |
      | user        | Task label: agent 1\n\nRead the record.                                                                                                                                                                          |
      | assistant   | tool call bash {"command":"cat $(find $PI_CODING_AGENT_DIR/workflows -name '*.log') \| cut -d ' ' -f 2-"}                                                                                                        |
      | tool result | bash returned: [INFO] log: the scan began\n[INFO] console.log: one file read\n[INFO] console.info: two files read\n[INFO] [warn] console.warn: one file skipped\n[INFO] [error] console.error: one file broken\n |
