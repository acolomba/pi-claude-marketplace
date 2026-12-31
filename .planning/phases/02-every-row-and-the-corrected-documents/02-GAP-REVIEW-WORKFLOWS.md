# Second reader W: workflow scripts of a plugin

This file holds only what does not fit in `W.json`. Line numbers of the engine (`@quintinshaw/pi-dynamic-workflows`) are those of version 3.19.1. "Lines" are the few lines of ours that go in front of the body of a script.

## Result

The list has 27 rows: 21 `route`, 6 `route-with-limit` (W-45, N-32, W-15, W-31, W-40, W-46), no `no-route`, and no `not-a-capability`. I recommend 16 rows to build, 8 to defer, and 3 to decline. Only N-32 has an entry in `gaps`: the engine itself allows at most 16 agents at the same time. The other five limits are the price of the route that I chose. For W-45, the row also names a way to close the limit and its cost. For W-46, it names one that I did not try.

## A mistake of mine: trial t15 reached an outside service

Trial t15 sent about eight requests to Amazon Bedrock. I did not intend that. The trial had no Claude model of its own, so the engine looked for the name `haiku` in Pi's whole model catalog and found one of Amazon Bedrock. Pi's provider for Bedrock then used the AWS variables of this container.

- AWS refused each request with `UnrecognizedClientException: The security token included in the request is invalid`.
- The requests held the trial prompt `x`, the standard texts of the engine and of Pi, and the path of my scratch folder. They held nothing about the project or its maintainer.
- `W/env.sh` now removes the AWS variables for each later trial. The script has the name `W/t15-do-not-rerun-uses-network.txt`, so that nobody runs it again.

The same can happen to a user. A Claude model name in a workflow can match a provider for which the user has no working key (W-13).

## Two routes that most rows share

**1. Lines that our `tool_call` handler adds when a run starts.** Pi lets the handler change `event.input` (`docs/extensions.md:973-990`), so it can replace the name of the workflow with the text of the script plus our lines.

- The lines stand on the same line as the end of the `meta` statement. They replace globals of the engine, such as `agent` and `parallel`, with functions of ours that call the engine's.
- The stored file stays byte for byte as the plugin has it. So WBRG-01 need not change.
- A step `workflow("other")` gets fresh globals. So the lines must hand over the text of the other script with the lines in it.
- A resumed run and a run that the user starts again with `r` in `/workflows` use the stored text of the run, which has the lines.
- A typed command never passes `tool_call` today, because the engine owns it. It gets the lines only when the command is ours (W-45).
- The cost: when the user saves a run with `/workflows save`, the saved text holds our lines too (`src/workflow-commands.ts:319-342`, `src/workflow-ui.ts:2062-2075`).

**2. A small file of ours inside each workflow agent.** The engine's setting `providerMiddlewareExtensions` loads a named, installed, and enabled extension file into each workflow agent (README 253-262, `src/agent.ts:279-339`, `942-1039`).

- The file can filter tools, count tokens, wait, end a silent request, run the hooks of the plugin, and give the agent MCP tools.
- The engine loads only an extension that Pi knows. So our package would name the file as a second extension in `pi.extensions`, and the file would do nothing in the main session. The engine loads the named file alone, so our whole extension stays out of the agents.
- The file knows the type of the agent without any mark, because the engine puts the text of the agent file first in the prompt (`src/workflow.ts:2881`, t37). So a tool list holds in a run without our lines too.
- No part of its path may be `workflow`, `pi-dynamic-workflows`, or `pi-subagents`, because the engine refuses such a path.
- Our extension must write that setting, or ask the user to do it. This touches D-PG8-09. The engine exports `loadWorkflowSettings` and `saveWorkflowSettings` for it (`src/index.ts:202-204`).
- W-12, W-18, W-19, W-31, W-46, N-33, N-34, N-35, and PWFL-02 need this file. W-15 and W-17 need it for their second step.

This gives an order of work. The handler and our own typed command come first (PWFL-01 with W-45), because a typed run gets no lines without them. The file inside the agent comes second (PWFL-02).

The lines run apart from our extension, so the two need a way to talk. I tried five:

| Way | Good for | Weak point |
| --- | --- | --- |
| A table of values in the lines (t18, t32) | Everything that is known when the run starts, such as the texts of the plugin's scripts | It cannot change during the run. |
| A mark in the agent's prompt, which our file removes (t19) | Limits and settings of one agent | It goes only from the lines to the agent. |
| Functions in `args` (t14, t38) | Live values, such as the token count | They are gone after a pause and a resume, because the engine reads `args` back from a JSON file. |
| A saved workflow of ours, which our extension writes again when a value changes, and which the lines read with `workflow(name)` (t41, t42) | Live values, also after a resume, with no agent | The engine's list of saved workflows shows it. A step that `workflow()` starts cannot read it, so the lines must hand the value down. All Pi sessions share the folder, so the name must hold the session. |
| A model of ours, which answers with a text (t25, t33) | A question with a value from the script, such as the path of a file, also after a resume | Each question is one more agent in the view of the run. |

## Answers to the questions of the task

**Lines around a script (t1, t27, t31).**

| Question | Answer |
| --- | --- |
| Does the engine accept the script with the lines? | Yes, also all eight workflow scripts of the official marketplace, with the same `meta` and the same agent calls. |
| Does `meta` still parse? | Yes. The fields `title` and `whenToUse` are kept too. |
| Does the check of forbidden calls still work? | Yes. `Date.now()`, `Math.random()`, `new Date()`, and `import("node:fs")` are refused as before. Our own lines must not contain such texts either. |
| Does a resumed run find its cached steps? | Yes. No finished step ran again. |
| Do the line numbers in errors move? | No. They are the same with and without our lines. (The engine itself reports a wrong line for line 5: 22 on 3.15.0, and 7 on 3.19.1.) |

One case costs work. A run that began without our lines and goes on with them runs again from the first step whose options the lines change, such as `effort` (t31). This cannot happen by itself, because a resumed run uses its stored text.

**The four options that the engine ignores.**

| Option | What we can do with it |
| --- | --- |
| `effort` | The lines rename it to `thinking`, with the same levels. They write in the level of the session where nothing else sets one. |
| `stallMs` | Our file in the agent measures the silence, and the lines start the agent again. |
| `disallowedTools` | The lines put the list into the prompt behind a mark. Our file reads the mark, removes it before the model sees it, and takes the tools away. |
| `bashCommandClamp` | The same way. Our file checks each `bash` call. |

Until our file exists, the lines must refuse an agent with one of the last two options, with an error that names the option. Today both are dropped without a word.

**The typed command (W-45).** Our extension can own it. It registers the command when it loads. The engine registers its commands later, at `session_start`, and gives way to a name that exists. The user would lose or notice this:

- The start needs one turn of the model, as in Claude Code, whose command also asks the model to call the tool.
- The engine's reading of `key=value` words is gone. Claude Code has none.
- While the agent is busy, the request waits.
- The engine refuses to save a run from `/workflows` under that name.
- The command of a removed plugin stays until `/reload`, as today.

There is a larger variant: the scripts lie in a folder of ours that the engine does not read, and our handler gives the engine the text (t32).

- For it: no command can appear twice, no saved workflow of the user can hold the name, the two scopes cannot share one folder (D-SI-02), and `/workflows` cannot rename or delete the file of a plugin.
- Against it: a workflow that the user saved and starts with its command can no longer run a plugin's workflow as a step (t36), the engine's list of saved workflows lacks the plugins, and each user needs one `reset`.

I recommend the smaller design, where the files stay where they are.

**The four variables.** For `N-32`, our `tool_call` handler sets the tool's argument `concurrency`, up to 16. The lines alone cannot follow the other three, because they do not see what happens inside an agent. Our file in the agent can: it waits for the first answer of a group (`N-33`), measures the silence (`N-34`), and counts the tries for a valid object (`N-35`).

## Real use in the official marketplace

Of 43 plugins in `claude-plugins-official`, two have workflow scripts: `claude-security` and `code-modernization`. The paths below start at `/root/.claude/plugins/marketplaces/claude-plugins-official/plugins/`.

- **The skills of `claude-security` stop when no tool has the exact name `Workflow`** (`claude-security/skills/claude-security/jobs/scan-codebase.md:80`, `scan-changes.md:89`, `triage-findings.md:11`). The engine's tool has the name `workflow`. This makes W-42 the most useful row of the list. Our own tool `Workflow` is also a good place for the list of the installed workflows (PWFL-04) and for the question before a run (PWFL-01).
- Five commands of `code-modernization` name `scriptPath` as a second way to start a workflow (`commands/modernize-harden.md:38`, `modernize-extract-rules.md:81`, `modernize-assess.md:26`, `modernize-reimagine.md:72`, `modernize-uplift.md:113` and `:199`).
- The script `claude-security:scan` waits 8, 25, 90, and 180 seconds between its tries, and it looks for `setTimeout` first (`scan.js:1144-1148`). The engine gives scripts no timers, so all its tries follow at once (W-28). In t27 the script made 15 agent calls in 0.1 seconds without timers, and one call in 4 seconds with them.
- All eight scripts use `whenToUse`, `agentType`, and `schema`. `scan.js` sets `effort`, `scan.js` and `triage.js` set `stallMs` (to the default value), and `extract-rules.js` reads `budget`. None sets `disallowedTools`, `bashCommandClamp`, `isolation`, or a model, and none calls `workflow()`.
- Each of the 25 agents of the two plugins has a `tools` list (W-17). In `claude-security`, 12 agents have `model: inherit` and 5 have `model: sonnet`, so W-13 matters there.

## Claims in our documents that are wrong or out of date

1. **The tool list of an agent in a workflow.** `docs/workflows-compatibility.md:125` (also `:215` and `:219`), the comments in `extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts:86-91` and `:260-272`, the note that a user sees (`:175-182`), and `.planning/research/STACK.md:288` and `:417` (F-38) say that the engine keeps an agent's tool list only with `builtin:codemode`.
   - From engine 3.19.1 on, the engine keeps a `tools` list for Pi's own tools without any setting (`src/agent.ts:1254-1256`).
   - For an agent with only `disallowedTools`, we write `excludeTools:`. The engine never reads that key, so `builtin:codemode` does not help either (t9). There the note promises something that is not true.
   - Out of date for the same reason: the unfiled draft `.planning/upstream/pi-dynamic-workflows-agent-tool-restriction.md`, `docs/prd/parity-gaps-prd.md:937`, and the backlog item `WFRESTRICTGATE-01`, whose trigger is met.
2. **Two scripts with one name.** `docs/workflows-compatibility.md:374` says that the install fails. In truth, the last script is installed. Lines `:190` and `:199` of the same file, `bridges/workflows/discover.ts:383-390`, and the scenario `features/workflow/collisions.feature` say so (D-PG8-07). When only the prefix of the plugin makes two names equal, both scripts are installed (D-PG8-18).
3. **The `args` of a typed command.** `docs/workflows-compatibility.md:123` (D-CF7-02) calls the form of `args` a gap of Pi that we cannot change. Our own command or our lines can change it (W-30).
4. **The question before a typed run.** `docs/workflows-compatibility.md:207` (D-CF7-01), `.planning/PROJECT.md:2745`, `.planning/research/STACK.md:262` and `:421` (F-46), and `WFLENGINE-01` in `.planning/BACKLOG.md` say that Pi gives no hook before the handler of the command. That is true, but it is no gap, because the command can be ours (W-45).
5. **Pi's built-in MCP.** `docs/workflows-compatibility.md:220` says that it cannot load in a workflow agent. The engine refuses only the name `builtin:mcp`. A small file of ours loads it with Pi's exported `createMcpExtension()` (t13, t35).
6. **Hooks and skills of a plugin.** `docs/workflows-compatibility.md:245` says that no setting restores them in a workflow agent, and `:221` reads as if that were final. The setting `providerMiddlewareExtensions` can load a small file of ours that runs hooks (t8, t19). The advice not to list our whole extension there stays right.
7. **`persistAgentSessions`.** `docs/workflows-compatibility.md:241` says that a project file can set it. That is true for 3.15.0. Version 3.19.1 ignores it in a project file (`src/workflow-settings.ts:120-136`, README 314).
8. **When `agent()` throws in Claude Code.** The table under "`agent()` failure semantics" (`docs/workflows-compatibility.md:143-167`) names two cases. Claude Code also throws after five tries without a valid object, after six silent tries, when the token target is used up, after 1,000 agents, and for a contradictory schema.
9. **`model: inherit`.** The title of the scenario at `features/workflow/agent-steps.feature:17` says that such an agent runs on the model of the session. The scenario has only one model, so it cannot show that. In truth, the engine uses the default model of Pi's settings, and `/model` changes only the session (t30). `docs/mcp-compatibility.md:438` names this scenario as its proof. Its own sentence is right.
10. **The first reader's research.** `.planning/research/FEATURES-CONTAINER.md:358` says that N-35 is documented for `--json-schema`, but the page also names workflow subagents. Line `:476` says "For each failure" for W-22, which is wrong. Line `:496` says that W-42 matters little for a plugin, and the official `claude-security` shows the opposite. `STACK.md:418` (F-39) and `:419` (F-40) call things gaps that have a route.

Two more differences have no row in my list:

- The engine's tool takes only an object as `args`, and Claude Code takes any JSON value. Our own tool `Workflow` closes this (t17).
- On engine 3.19.1, an agent with `tools: Read, Glob, Grep` gets only `read`, because the engine offers no `grep` and no `find`. Our file in the agent can add them (W-17).

## Not settled

- Where Claude Code shows `meta.title`, and how it prints `whenToUse`. No page says it, and the program holds only the texts.
- Whether a wrong model name in a workflow gives `null` or an error in Claude Code.
- The exact rules of `bashCommandClamp`. Only the program names the option.
- A real terminal for W-45: the menu, both load orders, and `/resume` into another project.
- Real providers for W-12 (a long thinking phase), N-33 (whether the cache is really read), W-31 (the token numbers), and W-40 (the error text of a usage limit).
- Whether a real model picks our tool `Workflow` when a skill names it.
- MCP servers with a sign-in, and MCP servers over HTTP, inside a workflow agent (W-46).
- The worktree lock of W-15 on Windows.
- The answers of our own model in t25 and t33 come from the test helpers of `@earendil-works/pi-ai`, which our rule pack forbids in the extension. The product needs its own small answer object, or an exemption from D-RG12-01.

## Trials

All scripts lie in `/tmp/claude-0/s/516178347256/scratchpad/ph2/W/`. To run one: `cd` to that folder, then `. ./env.sh && node tN.mjs 3.19.1` (or `3.15.0`). Each trial ran on both versions with a stand-in model and the engine's own code, unless the table says something else.

| Trial | What I tried | Result |
| --- | --- | --- |
| t1 | A script with and without our lines | See the answers above. A task that throws in `parallel` or `pipeline` gives `null` and one log line. `effort` arrives as `thinking`. |
| t2 | Options and globals of the plain engine, then with lines | Plain: no timers, no `console.debug`, no word about the four ignored options, and an unknown agent type runs with a log line. An invalid object ends the whole `parallel`. With lines: timers work, `args` is a string, an array, or `undefined`, and 4,097 items give an error. |
| t3, t3b, t4 | An agent file with `disallowedTools: bash, write` | 3.15.0 and 3.19.0 ignore the list, and `bash` really ran. 3.19.1 keeps it. |
| t5 | A stall watch in a model provider of ours | It works. It is a second way for W-12. |
| t6, t7 | A real Pi session with the real engine and our own command | Our command wins over the engine's. `No` starts no agent. `concurrency: 2` holds. A typed `[1,2]` arrives as an array. The stored file does not change. |
| t8 | Our file in the agent | It limits `bash` and asks again for a valid object. |
| t9 | `excludeTools:` alone, and both keys | `excludeTools:` alone keeps nothing on either version. With both keys, 3.19.1 keeps the list without a setting, and 3.15.0 only with `builtin:codemode`. |
| t10 | The engine's policy function (`setPreSpawnModelResolver`) | It can choose the model of an agent, refuse an agent, and hold back a group. The engine keeps only one such function, and the last one wins. |
| t11 | Worktrees after a run | Our code removed the unchanged worktree and its branch, and it kept the changed one. It found them through the lines `worktree kept: ...` in the log of the run. |
| t12 | `concurrency: 64` | 16 agents at once. The exported `runWorkflow` with a limiter of ours gave 60, but outside the engine's own run management. |
| t13 | Pi's built-in MCP in two agents through our file | Both called the tool of a plugin server, each with its own server process. |
| t14 | `+1k` in the user's message, in a real Pi session | The target was 1,000. Three agents ran, and the next one was refused at 1,214 output tokens with Claude Code's text. The engine's own `tokenBudget` counts all tokens and stopped after one agent. |
| t15 | A Claude model name without a usable model | See "A mistake of mine". The agent gives `null`, and the policy function of t10 can prevent it. |
| t16 | A usage limit | With lines, only the agent that hit the limit waits, and running agents finish. The plain engine pauses the run. |
| t17 | Our own tool `Workflow` | It starts a run with `scriptPath` and with an array as `args`. |
| t18 | Functions in `args`, and a table of the plugin's files in the lines | The functions are gone after a pause and a resume. The table still works. |
| t19 | A mark in the prompt for `disallowedTools` and `bashCommandClamp` | The model never sees the mark. The denied tool is not offered. The limits hold after a pause and a resume. A list that is not valid gives Claude Code's error text. |
| t20, t23 | Tries for a valid object | The variable set to 1, 2, 5, or 7 gives exactly that many requests. The plain engine has no limit when the model sends a wrong object again and again. |
| t21 | A group of agents with one common prompt start | The others wait until the first answer begins, at most as long as the variable says. An agent on another model does not wait. |
| t22 | A silent agent | The third try answered. A dead agent ended after six tries with `agent stalled on all 6 attempts`. A slow tool did not count as silence. |
| t24 | The state after `/resume` into another project, with the engine loaded first | The menu showed `demo:flow:1` and `demo:flow:2`. The plain name reached our question. |
| t25 | `workflow({ scriptPath })` through a model of ours that answers with the text of the file | A file that an agent wrote during the run ran as a step, also after a pause. A missing file gave an error. |
| t26 | The start commit of a new worktree | Our file moved it to `origin/HEAD` before the first request. The checkout of the project did not change. |
| t27 | The eight official scripts | See above. |
| t28 | Both tools in one session | Our `Workflow` hides the engine's `workflow` with `prepareLoadout` and can still call it. |
| t29 | An unknown agent type | The plain engine ran the agent with all tools. With lines, the call failed with the list of the known types, and no agent started. |
| t30 | The model and the level of an agent that names none | The plain engine used the defaults of Pi's settings. With lines, the agent used the model and the level of the session. |
| t31 | A run that begins without the lines and goes on with them | It ran again from the first step with `effort`. |
| t32 | The scripts in a folder of our own | The menu showed one command in the case of t24. The question came, and a step by name worked through a table in the lines. |
| t33 | The token count after a pause and a resume, through a model of ours | The run stopped at 1,120 tokens with a target of 1,000. The trial itself supplied the count. |
| t34 | One server process for all agents, with `createTransport` of Pi's `createMcpExtension` | Three agents used one process. |
| t35 | A small program between Pi and the server | The main session and two agents used one process, and the agents read what the main session had stored. Without the program, each had its own process and its own state. |
| t36 | A step that names a workflow which the engine does not know | The step fails. The engine reads the name as the text of a script. |
| t37 | Our file in the agent, with four forms of tool lists, labels that say nothing, and no lines | Each agent got exactly the tools of its list on both versions, with `grep` and `find` for the reader. |
| t38 | Lines that answer the engine's option `keepWorktree` when the agent has ended | In a run without a pause, the engine itself removed the unchanged worktree and kept the changed one. I do not recommend this way: nobody promises that the engine reads the option so late, and t39 shows a trap. |
| t39 | The same with two agents that have one label, then a pause and a resume | The engine reads the option at the start of a call too, for the key of the cached step (`src/workflow.ts:2834`). When the lines answered by label, finished steps ran again. With a number for each call, none did. |
| t40 | `keepWorktree: false` for each agent, and a `git worktree lock` that our file holds on a changed worktree, with a pause and a resume in a new manager | Unchanged worktrees went away when their agent ended, and changed ones stayed. **Without our file in the agent, the engine removed the changed worktrees and their branches, so that work was lost.** |
| t41 | The token count of t33, read from a saved workflow of ours | The run stopped at 1,120 tokens with a target of 1,000, with no extra agent in the view. |
| t42 | The lock of t40, but the lines first ask a saved workflow of ours whether our extension is active | As in t40, and no finished step ran again. An agent that the pause stopped after a change kept its worktree. When our extension was gone after the pause, no worktree was removed, and the finished steps with a worktree ran again. |
