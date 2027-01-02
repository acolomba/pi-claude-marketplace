# PHEV-11 trial of WorktreeCreate on Pi 1.11.0

Pi passes changes to a direct `subagent` call through to pi-subagents 0.91.0. A `tool_call` handler can set `worktree: false` and `cwd` to the directory that the hook names. It can also block the call. Both results held in the foreground and in the background.

## Evidence

I ran the trials on Marbles on 2027-01-01 with Node v26.13.1 and source revision `9deb887c00a3aec747af0388968572620d11aab9` on `features/gaps17`. Pi ran offline in a disposable home with a scripted provider on loopback. A temporary extension simulated the hook answer. This tests propagation and refusal through the installed packages. It leaves plugin registration, hook execution and parsing to the implementation tests.

| Request | What the child and the caller reported |
| --- | --- |
| Direct, foreground and background | Each child ran `pwd -P; cat canary`. The physical path matched the chosen directory (`hook-fKFRzl` and `hook-THHaJc` respectively) and the file read `HOOKFOLDER`. |
| Direct, blocked in both modes | Pi reported a tool error with `DENIEDBYTRIAL`. The provider saw zero requests for either child. |
| One child in `tasks`, change only its `cwd` at `subagent_launch` | The child stayed in the project. It could not read the canary. |
| One child in `tasks` or an inline `runs.all` script, link at launch | All four combinations of tool and mode read the canary and returned the physical path that the handler selected. |
| Refuse the nested launch, foreground | Neither child contacted the provider. The tasks workflow failed. The script finished with a child result of `ok: false`. |
| `workflow` of pi-dynamic-workflows 3.15.0 | The fixture returned `Tool workflow not found` in both modes. Neither run tested a change to `args`. |

## Reproduction

Use the optional peers from `scripts/install-test-peers.mjs` and the `realStarts.run` fixture in `features/lib/real-subagent-child.ts`. Use the builtin profile, a user plugin agent `demo:trial` with Bash and one task marker per start. Add the temporary extension to the main Pi's `PiProcess.start` profile. Script the loopback model to call `subagent` with that agent, its task text, `worktree: true` and each value of `async`. Give each child one Bash call as above. Compare the provider's request list and child results with the handler log and the main Pi's tool results.

In the extension's `tool_call` handler, create a fresh directory under the fixture home and put the canary there. Change the direct call in place as above. For refusal, return `{block:true, reason:"DENIEDBYTRIAL"}` before creating a directory. For the link cases, first turn off worktrees on the outer call and give the task or literal script item a unique, absent absolute path. When Pi offers that exact path in `subagent_launch`, create a directory with the canary and link the offered path to it. For the negative control, give the task the project directory and change only the nested call's `cwd` to the canary directory.

The disposable scripts under ignored `tmp/worktree-trial/` ran with `node --import "$PWD/scripts/isolated-pi-home.mjs" tmp/worktree-trial/run.mjs` and these argument groups. Each runner exited 0. The tool results above distinguish success from failure.

- `direct directdeny directbg tasks script`
- `directdeny directdenybg tasksofferonly tasksdeny scriptdeny`
- `tasksbg scriptbg dynamic dynamicbg`

## Workflow limits

For static tasks, the outer call can supply each directory up front. That can run a hook even if the workflow never starts that child. Waiting for the launch requires a link or companion support for changing the directory. A link affects project discovery, needs a safe location and cleanup, and leaves pi-subagents unaware that the child uses a worktree. The trial used only literal items and a disposable home. It proves neither script rewriting in general nor safe link management.

The companion's `docs/workflows.md` lines 155–164 describe the launch offer. A handler can change the task or agent. Schedules, automatic resumes, RPC and SDK starts, nested workflows inside children and sessions without the launch tool can miss the offer. For pi-dynamic-workflows, `src/workflow.ts` lines 1071–1082 and 1278–1292 accept an absolute directory with isolation off. The function in `args` proposed in [the gap review](../01-the-ledger-and-its-gate/01-GAP-REVIEW.md) still needs a real trial and a plan for resume from JSON. Keep workflow support open.
