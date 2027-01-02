# Dynamic workflow trial for PHEV-11

**Section 6c works for a live inline script.** In foreground and background runs, the installed workflow engine called an asynchronous function supplied in `args` by a Pi extension. The child used the returned folder. A resume from disk lost the function. Keep the workflow row open until the supported launch and resume paths are decided.

## Live Pi trial

Marbles, 2027-01-01, Node v26.13.1, Pi 1.11.0, `@quintinshaw/pi-dynamic-workflows` 3.15.0 from the optional peer cache. The worktree was on `features/gaps17` at `8fd754c7` with concurrent bridge edits. The test used the installed packages unchanged, a disposable home and a scripted loopback provider. The probe simulated the hook's choice of folder.

The [earlier trial](13-WORKTREE-TRIAL.md) could not find the tool. This time `pi.getAllTools()` included `workflow` and `pi.getActiveTools()` omitted it. With `tool_search` active the companion defers the workflow tools (`src/pi-extension.ts`, lines 337–347). The probe used `pi.setActiveTools` in its disposable session to expose the registered tool for a direct scripted call. No production activation change is needed for this test.

| Request | Pi result | Child observation |
| --- | --- | --- |
| Foreground | Completed one agent | Two loopback model calls. Bash returned the selected `home/chosen-3FpCFf` and `CHOSEN`. |
| Background | Returned run ID `trial-mydff7qa-0xt7sj` | Two loopback model calls. Bash returned the selected `home/chosen-xL02hR` and `CHOSEN`. |
| Foreground callback threw `DENIEDBYTRIAL` | Tool error `Workflow was aborted` | Zero child model calls. The caller did not see the thrown text. |

The child ran `pwd -P; cat canary`. Both physical paths matched the paths independently recorded by the probe. Each folder was under the fixture's home directory, outside the project and outside git.

## Reproduction

The disposable scripts are ignored by Git. With the optional peers already installed, these commands both exited 0.

```sh
PI_OFFLINE=1 node --import "$PWD/scripts/isolated-pi-home.mjs" tmp/dynamic-trial/run.mjs fg bg deny
PI_OFFLINE=1 node --import "$PWD/scripts/isolated-pi-home.mjs" tmp/dynamic-trial.mjs
```

To repeat the live trial independently, use `realStarts.run` from `features/lib/real-subagent-child.ts` with the builtin profile, `workflows: []` to load the engine and one task marker per call. Add the probe to the main Pi's extension list. In `tool_call` for `workflow`, add an async `choose` function to the existing `input.args` object. It creates a unique folder with a canary and returns its absolute path, or throws before creation for the refusal case. Insert the two declarations below **after** the required metadata export in the submitted script. Leave the call to `agent` unchanged. Run once for each value of `background`.

```js
export const meta = { name: "Trial", description: "Check the child folder", phases: [{ title: "Check" }] };
const native = globalThis.agent;
const agent = async (prompt, opts = {}) => opts.isolation === "worktree"
  ? native(prompt, { ...opts, isolation: false, cwd: await args.choose() })
  : native(prompt, opts);
phase("Check");
return await agent("replace with the task marker", { isolation: "worktree" });
```

## Persistence and execution boundary

The second command used the package's exported `createWorkflowTool` and `WorkflowManager` with a stub agent runner that launched a shell in the supplied cwd and checked the canary. The actual workflow parser, VM, foreground and background execution, run store and resume logic all ran. The runner received the chosen directory in both modes. A rejected callback left the background run failed with `STOP_REQUEST` and no child.

For a separate failed run the initial args held a label and the function. The persisted args held only the label. A fresh manager accepted `resume(runId)`, then the run failed with `TypeError: args.choose is not a function` before a child started. Another fresh manager accepted `resume(runId, {args})` with a new function and the original label. That retry launched one child in the chosen folder and completed. This was a failed-run retry. A paused run with a partially replayed journal was not tested.

- The tool passes live args to the manager. The VM exposes those args in the script context (`src/workflow-tool.ts`, lines 316–355 and `src/workflow.ts`, lines 2173–2202). The VM restricts nondeterministic APIs. The engine itself describes the VM as unsuitable for security isolation (`src/workflow.ts`, lines 632–642). A host callback is callable by script code and could be invoked independently of an agent launch.
- The engine rejects a cwd alongside worktree isolation. Setting `isolation: false` bypasses built-in worktree creation and allows an existing absolute directory (`src/workflow.ts`, lines 1074–1084, 1278–1292 and 2801–2822). This leaves ownership and cleanup with the hook.
- The manager saves args through JSON and reads them back on resume unless given fresh args (`src/workflow-manager.ts`, lines 1692 and 1923–1967, `src/fs-persistence.ts`, line 107). The tool's explicit resume path forwards replacement args (`src/workflow-tool.ts`, lines 277–286).

## Options for review

1. Keep the workflow limitation. This avoids changing script semantics or exposing a hook runner to workflow code.
2. Consider a narrower route for explicit inline calls with a live tool handler. It would need a guarded callback, a clear refusal on resume without that callback, and a way to preserve the user's existing args and metadata. This trial used a fixed script. It does not establish safe rewriting of arbitrary JavaScript, agent-type defaults, saved commands or nested workflows.
3. If support must include autonomous resumes, seek a companion launch API that resolves the folder at execution time. A callback stored in JSON cannot provide that guarantee.
