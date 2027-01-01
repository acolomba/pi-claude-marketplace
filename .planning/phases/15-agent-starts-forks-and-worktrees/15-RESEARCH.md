# Independent routes

- FK-05. [Claude Code environment variables](https://code.claude.com/docs/en/env-vars) and the local 2.1.332 binary identify CLAUDE_CODE_DISABLE_BACKGROUND_TASKS. FEATURES-SKILLS-AGENTS.md records the waiting behavior for 1. The extension's createForkRunner receives env and calls forkLane once before choosing either pi-subagents transport. Keep running-name protection and the child guard.
- AR-05. [Claude Code delegation](https://code.claude.com/docs/en/sub-agents#invoke-subagents-explicitly) gives the model the user's message. An explicit mention should preserve the task context. The main session can use before_agent_start and the trusted winning files in agent-models. Avoid advertising shadowed definitions.
- SK-12. mcp-limits currently assumes plugin server names. Check raw names on direct, gateway and proxy calls without weakening ownership checks. SK-17 needs a workflow trial.
- FK-12 and FK-14 need companion trials. A waiting child lacks ambient extensions. A background completion notification belongs to pi-subagents. Check its supported APIs before considering a second message or any change to Pi.
- PHRN-09. The Stop prompt trial in docs/research/claude-skill-hooks.md distinguishes skill and plugin lifetimes. Same-message calls and path filtering remain separate evidence obligations.

The installed Claude Code 2.1.332 binary maps the background switch to H.bool(), which parses with De. It trims and folds case, then accepts 1, true, yes and on. docs/research/claude-forked-skills.md records the waiting contract for 1. Test explicit background true to rule out a change to the default alone.

## Companion trials on Marbles

Node v26.13.1, pi-subagents 0.91.0, pi-dynamic-workflows 3.15.0. Synthetic inputs exercised the installed libraries without starting a live agent, server, model or adapter.

- FK-12. buildInProcessChildLaunch rejected a runtime-only adapter snapshot. Built-in registration by index.ts with required child-hooks.ts failed the extension identity check. A matching required path accepted the grant. A selector resolved a direct adapter name but the child diagnostic still reported it missing until the registry held that name. See src/runs/shared/child-launch.js and child-tool-plan.js.
- FK-14. registerSubagentNotify delivered a subagent-notify before the delivery promises resolved. An idle wake triggered a turn, a held one did not. details.runs carried IDs, agents and status without previews. For the same two agents, formatGroupedCompletion gave identical text for previews ["a\n\n2. worker\nb","c"] and ["a","b\n\n2. worker\nc"]. Result-watcher awaits delivery before the completion event. A text split would lose provenance.
- SK-17. applyThinkingSuffix and resolveEffectiveThinking gave the same high for an explicit suffix, an agent level and an override. approveWorkflowChildLaunch preserved a changed task and discarded a changed model for a missing, bare or explicitly qualified original model. In pi-dynamic-workflows, classifyModelSource reported default for both inherited and configured models. Its process-wide resolver cannot distinguish sessions. These observations do not establish a general effort fallback.
