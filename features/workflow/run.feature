Feature: Workflow run

  A workflow command, the model by name or with a script it writes, or a sibling script starts a
  run, and the script reaches only what the engine gives it. Claude Code asks first in its manual
  permission mode, and here no question comes. A scripted model and a local marketplace stand in.

  Background:
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: Running a bridged workflow completes with the result its script returns
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user runs the workflow command "/demo:hello"
    Then the workflow run ends with the status "completed" and the result "Hello from demo."
    Then the workflow engine shows these notices:
      | notice              |
      | started /demo:hello |

  Scenario Outline: Typed text reaches the workflow script as the engine's argument object, because the engine runs the command itself
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/echo.js" with this text:
      """
      export const meta = {name:"echo",description:"Echoes its arguments."};

      return JSON.stringify(args);
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user runs the workflow command "<typed command>"
    Then the workflow run ends with the status "completed" and the result '<returned text>'
    Then the workflow engine shows these notices:
      | notice             |
      | started /demo:echo |

    Examples:
      | typed command                   | returned text                                                          |
      | /demo:echo first second who=Ada | {"who":"Ada","_":"first second","_raw":"first second who=Ada"}         |
      | /demo:echo                      | {"_":"","_raw":""}                                                     |
      | /demo:echo a=1 b= =c x=y=z tail | {"a":"1","b":"","x":"y=z","_":"=c tail","_raw":"a=1 b= =c x=y=z tail"} |

  Scenario: A workflow whose script throws ends failed with the error it threw
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/nope.js" with this text:
      """
      export const meta = {name:"nope",description:"Always fails."};

      throw new Error("Nope.");
      return "never";
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user runs the workflow command "/demo:nope"
    Then the workflow run ends with the status "failed" and the error "Nope."
    Then the workflow engine shows these notices:
      | notice             |
      | started /demo:nope |

  Scenario: The model starts a workflow by name with an argument object, and the script receives the object
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/echo.js" with this text:
      """
      export const meta = {name:"echo",description:"Echoes two fields."};

      return "who=" + args.who + " n=" + args.items.length;
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply        | tool     | arguments                                                   |
      |              | workflow | {"name":"demo:echo","args":{"who":"Ada","items":["a","b"]}} |
      | Run started. |          |                                                             |
    When the user prompts "Start the echo." and the model starts a workflow run
    Then the model receives these calls:
      | call | role        | text                                                                           |
      | 1    | user        | Start the echo.                                                                |
      | 2    | user        | Start the echo.                                                                |
      | 2    | assistant   | tool call workflow {"name":"demo:echo","args":{"who":"Ada","items":["a","b"]}} |
      | 2    | tool result | workflow returned: started the workflow echo                                   |
    Then the workflow run ends with the status "completed" and the result "who=Ada n=2"

  Scenario: A workflow that calls a sibling by its installed name returns the sibling's result
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/inner.js" with this text:
      """
      export const meta = {name:"inner",description:"Answers the outer workflow."};

      return "inner got " + args.word;
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/outer.js" with this text:
      """
      export const meta = {name:"outer",description:"Calls the inner workflow."};

      const answer = await workflow("demo:inner", {word:"hi"});
      return "outer: " + answer;
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user runs the workflow command "/demo:outer"
    Then the workflow run ends with the status "completed" and the result "outer: inner got hi"
    Then the workflow engine shows these notices:
      | notice              |
      | started /demo:outer |

  Scenario Outline: The <global> of a workflow script gives the script the same value as in Claude Code
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/try.js" with this text:
      """
      export const meta = {name:"try",description:"Tries one global."};

      <script>
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user runs the workflow command "/demo:try"
    Then the workflow run ends with the status "completed" and the result '<returned text>'
    Then the workflow engine shows these notices:
      | notice            |
      | started /demo:try |

    Examples:
      | global            | script                                                                                                                                                                         | returned text          |
      | parallel function | let go; const ready = new Promise((resolve) => { go = resolve; }); return JSON.stringify(await parallel([() => ready, () => { throw new Error("No second."); }, async () => { go("first"); return "third"; }])); | ["first",null,"third"] |
      | pipeline function | return JSON.stringify(await pipeline(["a", "b"], (item) => { if (item === "b") { throw new Error("No b."); } return item + 1; }, (last, item, index) => [last, item, index])); | [["a1","a",0],null]    |
      | budget object     | return JSON.stringify([budget.total, budget.spent(), String(budget.remaining())]);                                                                                             | [null,0,"Infinity"]    |

  Scenario Outline: A workflow script that reaches for <something outside the script> ends failed
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/reach.js" with this text:
      """
      export const meta = {name:"reach",description:"Reaches outside its script."};

      <script>
      return "reached";
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user runs the workflow command "/demo:reach"
    Then the workflow run ends with the status "failed" and the error "<error>"
    Then the workflow engine shows these notices:
      | notice              |
      | started /demo:reach |

    Examples:
      | something outside the script | script                               | error                                        |
      | a module with import()       | await import("node:fs");             | A dynamic import callback was not specified. |
      | a module with require()      | require("node:fs");                  | require is not defined                       |
      | Node's own file functions    | process.getBuiltinModule("node:fs"); | process.getBuiltinModule is not a function   |

  Scenario: A workflow that a workflow calls cannot call a third one
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/inner.js" with this text:
      """
      export const meta = {name:"inner",description:"Calls a workflow of its own."};

      return await workflow("demo:deepest");
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/deepest.js" with this text:
      """
      export const meta = {name:"deepest",description:"Is never reached."};

      return "reached";
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/outer.js" with this text:
      """
      export const meta = {name:"outer",description:"Calls the inner workflow."};

      return await workflow("demo:inner");
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user runs the workflow command "/demo:outer"
    Then the workflow run ends with the status "failed" and the error "workflow() can nest only one level deep"
    Then the workflow engine shows these notices:
      | notice              |
      | started /demo:outer |

  Scenario: The model starts a workflow from the script text it writes, and the script calls a workflow of the plugin
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply        | tool     | arguments                                                                                                                            |
      |              | workflow | {"script":"export const meta = {name:\"draft\",description:\"Calls hello.\"}; return \"draft: \" + await workflow(\"demo:hello\");"} |
      | Run started. |          |                                                                                                                                      |
    When the user prompts "Draft a workflow." and the model starts a workflow run
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                    |
      | 1    | user        | Draft a workflow.                                                                                                                                       |
      | 2    | user        | Draft a workflow.                                                                                                                                       |
      | 2    | assistant   | tool call workflow {"script":"export const meta = {name:\"draft\",description:\"Calls hello.\"}; return \"draft: \" + await workflow(\"demo:hello\");"} |
      | 2    | tool result | workflow returned: started the workflow draft                                                                                                           |
    Then the workflow run ends with the status "completed" and the result "draft: Hello from demo."

  Scenario: The budget object of a workflow that the model starts with a token budget gives the script the total, what is spent, and what remains
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/spend.js" with this text:
      """
      export const meta = {name:"spend",description:"Reads its budget."};

      const read = () => [budget.total, budget.spent(), budget.remaining()];
      const before = read();
      await agent("Count to one.");
      const [total, spent, remaining] = read();
      return JSON.stringify([before, total, spent > 0, remaining === total - spent]);
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool     | arguments                                                    |
      |           | workflow | {"name":"demo:spend","tokenBudget":500000,"background":false} |
      | One.      |          |                                                              |
      | Run done. |          |                                                              |
    When the user prompts "Start the count." and the model starts a workflow run
    Then the workflow run ends with the status "completed" and the result "[[500000,0,500000],500000,true,true]"
    Then the model call 2 receives these messages:
      | role | text                                |
      | user | Task label: agent 1\n\nCount to one. |
