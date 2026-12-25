# pi-subagents hook lifecycle for foreground children

Local draft for pi-subagents 0.89.2 under [D-RG-02, D-RG13-04, D-FCH-01 and D-FCH-04](../PROJECT.md). Nothing sent.

It would unblock a plugin's hooks in a child under a capability ceiling that denies extensions, and a `SubagentStop` hook that takes longer than one second. It would also put the way into a foreground child on a documented footing.

## What this extension does today

A foreground child runs in Pi's own process and loads no ambient extension. Since 2026-12-24 this extension reaches it through pi-subagents' registry of required child extensions (D-FCH-01). The main session adds one small file for its session id. pi-subagents loads that file in each child of the session, and the file registers the plugin's hooks in the child. So a guard sees the child's tool calls, start context reaches the child, and a `SubagentStop` block keeps it running. No agent file changes, and nothing imports pi-subagents.

An earlier version of this draft asked for a child marker with the agent name, for a start hook and a settle hook of each child, and for a scoped path for tool events. This project does not need them any more. It also asked for a guard that a delegation can require. A required child extension that fails to load already ends the launch, so a host can have such a guard. This extension does not use that for its agent checks yet.

## What the user sees

- pi-subagents ends a child one second after its last answer. A plugin whose `SubagentStop` hook runs the tests and blocks when they fail does not work: the block comes too late, the child takes no second turn, and the call ends as a success. The user gets no message about it. In Claude Code the hook has its full timeout.
- A child under a capability ceiling with `denyExtensions` runs without the plugin's guards. pi-subagents refuses the launch while a host requires a file, so this extension takes its file back and only observes the start and the end of the child.
- A release of pi-subagents that moves the registry turns the guards off in every foreground child. The user gets no message about that either.
- Another extension that registers its own required file after this one gets an error, because a session takes one registration.
- An agent hook of Claude Code can check the work of a subagent. In a background child of pi-subagents, a delegation gets no answer at all, so this extension skips the check there with one debug line.

## Proposed companion contract

- SAGAP-01: give the registry of required child extensions a documented and stable entry point that a soft dependency can use without an import. The documents name the function `registerRequiredChildExtensions`, and an extension in another folder cannot import it. A documented key on `globalThis` or a request on `pi.events` would do.
- SAGAP-01: let more than one host register for the same session. Each host removes its own entries and no others.
- SAGAP-01: under a capability ceiling with `denyExtensions`, keep the entry of a host that the ceiling's owner allows. If no entry may load, start the child without it and report that it did not load, so that the host can warn the user or stop the child.
- SAGAP-10: at the end of a child, wait for the handlers of `agent_before_settle` first, and start the one second after they returned. A time limit of the run still applies. The same rule is needed in a foreground child and in a background child.
- For a delegation from a background child, refuse at once with a reason, or offer a flag that says that delegations do not work there. A caller cannot tell a missing listener from a slow start today.

## Isolated reproduction

Use Pi 1.9.1 and the cached pi-subagents 0.89.2 with a clean environment, a temporary home and Pi agent folder, `PI_OFFLINE=1` and a scripted model on loopback.

1. SAGAP-10, run on 2026-12-24. Install a plugin with a `SubagentStop` hook that waits and then answers with a block, and start one child. The [evidence page](../../docs/research/claude-subagent-hooks.md#extensions-and-the-end-of-a-child) names the lines of pi-subagents that end the child.

   | Child | The hook waits | Result |
   | --- | --- | --- |
   | foreground | 2 seconds | The block was lost. The child took no second turn, and the call ended as a success |
   | background | 2 seconds | The block was lost, and the state of the run was `complete` |
   | foreground | 0.1 seconds | The child got the feedback and ran the hook again with `stop_hook_active: true` |

2. SAGAP-01, run on 2026-12-24 with an early version of this work. Register a required file and a ceiling with `denyExtensions: true` for one session, and start a child. pi-subagents refused the launch: `Capability ceiling from probe denies extensions but this host requires: pi-claude-marketplace.`
3. SAGAP-01, read in the code of `src/shared/required-child-extensions.js`. Call `registerRequiredChildExtensions` twice for one session. The second call throws `Required child extensions are already registered for session '<id>'; dispose them first.`
4. The delegation from a background child. In a background child with `PI_SUBAGENT_CHILD=1`, emit `prompt-template:subagent:request` from four handlers, with a local limit of three seconds each. The four waits took 12 seconds in total, with no start and no reply ([background probe](../milestones/runtime-gaps-phases/13-agent-hooks/13-UPSTREAM-PROBE.md)).

With the proposed contract, the first two rows of step 1 end as the third one does, step 2 starts the child and reports the missing entry, step 3 registers both hosts, and step 4 gets its answer at once.
