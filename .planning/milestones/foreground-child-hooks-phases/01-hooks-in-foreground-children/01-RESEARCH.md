# Phase 1: Hooks in Foreground Children - Research

**Researched:** 2026-12-24
**Domain:** the hooks bridge of this extension inside in-process pi-subagents children
**Confidence:** HIGH for reach, dispatch and order (real children ran); MEDIUM for the handshake (part prototype, part design)

<user_constraints>

## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Locked by the maintainer

- Item 10 of the review: plugin hooks run in the subagents that the main session waits for, before the branch ships (D-RG17-16).
- Nothing is sent to pi-subagents (D-RG-02).

#### Locked by earlier decisions

- Claude Code's behavior is the default. `docs/research/claude-subagent-hooks.md` holds the evidence, and `docs/research/claude-forked-skills.md` holds the run of the child-only entry.
- Agent hooks run in the main session only (D-RG13-04), and an agent hook's child runs no plugin hook, as in Claude Code's guard against a hook that starts itself.
- A tool limit fails closed (T-06-12, D-RG5-04, D-RG6-04). The hooks code must not change that.
- Project trust and shared scope roots decide the hooks (D-LOC-01, D-SI-01).
- A background child already runs its hooks. Its behavior must not change.

#### Direction to prove first

- pi-subagents loads a file named in an agent's `subagentOnlyExtensions` in that agent's children only. `fork-child.ts` is such a file for a waiting fork. The preferred design reuses the hooks bridge of a background child in that entry and adds no second dispatcher.
- The generated file of a plugin agent names the entry. An agent file that an earlier version wrote must get the entry without a reinstall, or its limit must be documented.
- The main session stops observing a child only after proof that the child's entry runs its hooks. Otherwise it observes as today, so no event is lost and none runs twice.
- An agent that no plugin installed, such as `delegate` or a user's own agent, is the open question. Look for a way that changes no file of the user and imports nothing of pi-subagents. With no way, document the limit with evidence.

### Claude's Discretion

- The shape of the handshake between the two sides, the names, the modules, and the split into plans.

### Deferred Ideas (OUT OF SCOPE)

- MCP tools of a plugin in a foreground child.
- `isolation: worktree` (AGTWORKTREE-01).

</user_constraints>

<phase_requirements>

## Phase Requirements

| ID | Description (short; the full text is in REQUIREMENTS.md) | Research support |
| --- | --- | --- |
| FCH-01 | `PreToolUse` sees each call of a foreground child, with `agent_id` and `agent_type`, and can block it or change its input | Runs P1 and P2: block and `updatedInput` both worked in a real child |
| FCH-02 | `PostToolUse` and `PostToolUseFailure` see the results, and their feedback reaches the child | Run P2: `additionalContext` reached the child. Run P9: `PostToolUseFailure` ran in a fork child |
| FCH-03 | `SubagentStart` context reaches the child before its first request | Runs P2 and P9: the text was in the first provider request |
| FCH-04 | A `SubagentStop` block keeps the child running, limit 8 | Runs P2 (command hook) and P12 (prompt hook). The limit is per runtime and the child has its own; the count to 8 was not run |
| FCH-05 | Each start, end and failure event runs once; the main session observes a child that does not run its own hooks | Handshake section. Run P7 showed the double `StopFailure` that a missing end record causes |
| FCH-06 | Waiting fork, plugin agent, in-process workflow child, and other agents where there is a way | There is a way for all of them: runs P3 to P6 and P9 |
| FCH-07 | Tool limits hold; a hooks failure never ends the child or lifts a limit | Run P9 showed a limit bypass with the naive order; run P10 showed the fix. Run P13 showed what a throwing entry does |
| FCH-08 | The child changes no state of the main session; trust and scope roots decide | Separate `HooksRuntime` per child, and the table of environment reads below |
| FCH-09 | An agent hook's child runs no plugin hook | Run P11: the gate held |
| FCH-10 | Documents | The list "Statements that must change" |

</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Do not commit to `main`. Use the `committing` skill, and never `--no-verify`.
- Before a function changes, trace its callers.
- A visible change ships with a cucumber scenario under `features/` that fails without the change.
- `npm run check` stays green: typecheck, ESLint, fallow, Prettier, source/test pairs, unit and integration tests, cucumber under both MCP profiles, and 100% direct coverage of each source-test pair (NFR-6).
- Only `platform/pi-api.ts` imports the Pi package. No `console.*`, no `process.stdout`, no `ctx.ui.notify` outside `shared/notification-dispatch.ts` (IL-2).
- Bridges may import `domain`, `persistence`, `shared` and `platform` only. A bridge never imports an orchestrator.
- Dependencies are parameters, not test-only module seams. Comments state a reason and cite durable IDs, never phase or plan numbers.
- Nothing may throw past a Pi event (NFR-2).
- Every plan SUMMARY has a `## Threat Flags` section.
- Markdown is formatted by mdformat. Documents use the `simple-english` and `humanizer` skills.
- Never touch the real `~/.pi` in a test. Use a hermetic home.

## Summary

The full hooks lane works in a foreground child. A scratch prototype of about 60 changed lines ran the existing bridge, not a second dispatcher, in real in-process children of pi-subagents 0.89.2 under Pi 1.9.1. A `PreToolUse` hook blocked a call and rewrote another. A `PostToolUse` hook gave the child feedback. `SubagentStart` context was in the child's first request, and a `SubagentStop` block made the child go on. The child's hooks named the main session and its transcript.

The open question about other agents has a good answer. pi-subagents keeps a registry of "required child extensions" on `globalThis`, and it documents that registry for hosts. An extension that adds one entry for its own session gets that file loaded in every native child: plugin agents, `delegate`, a user's own agent, `chain`, `tasks`, workflows, nested children and forks. All of these ran in the probe. No agent file changes, so files of an earlier version need nothing, and no file holds an absolute path that goes stale. This replaces the `subagentOnlyExtensions` part of the direction in CONTEXT.md for ordinary agents. Forks and agent hooks keep `fork-child.ts`.

The price is a stricter contract. A required extension that fails to load fails the launch, and so does a capability ceiling with `denyExtensions`. Both were reproduced. So the entry must be tiny, must never throw, and must be withdrawn when a ceiling denies extensions or the file is gone.

**Primary recommendation:** register a tiny `child-hooks.ts` in pi-subagents' required-extension registry from the main session. Let it call a factory that the main session put on `globalThis`, which registers the existing hooks bridge on the child's `pi` with a new `HooksRuntime` of kind "foreground child". In a fork, `fork-child.ts` calls the same factory between its early and its late limit handler.

## Runs

All runs used Pi 1.9.1, pi-subagents 0.89.2 (the declared floor), Node 26.15.1, the harness `features/lib/real-subagent-child.ts`, a loopback scripted provider, `PI_OFFLINE=1` and a hermetic home. Scratch files: `/home/acolomba/.claude/jobs/cfe5edaa/tmp/fch-probe/repo` (`drivers/*.ts`, `run.sh <driver> <case>`, about 41 seconds each). No test suite ran.

| Run | Child | Result |
| --- | --- | --- |
| P1 `single` | plugin agent, single call | tool hooks ran in the child with `session_id` and `transcript_path` of the main session, `agent_id` = the child's session id, `agent_type` = `demo:runner`. The entry was ready in 6.4 ms |
| P2 `lane` | plugin agent, single call | the four lanes of question 1 all worked; second `SubagentStop` had `stop_hook_active: true` |
| P3 `many user`, `many delegate` | a user's agent file; the builtin `delegate` | both ran every hook once in the child, with no change to any agent file |
| P4 `many chain`, `many parallel` | foreground chain and workflow, a user agent and a plugin agent | each child ran its own four events once, and the chain kept its order |
| P5 `many background` | background workflow whose children run in Pi's process | the same |
| P6 `many nested` | a child that starts a child | both children ran their own hooks. The inner child names the outer child as its session (one hop, D-PG6-02) |
| P7 `many fail` | child whose model call fails | `StopFailure` ran twice: once in the child, once by the observer, because the prototype recorded no end. The handshake must record it |
| P8 `many bgsingle` | plugin agent in the background | the runner child loaded the entry too, and it returned at once. Each event ran exactly once |
| P9 `fork`, naive order | waiting fork with `disallowed-tools: Bash(rm *)` | **limit bypass**: a hook rewrote `echo plain` to `rm sneaky`, and `rm` ran. Identity was wrong too (see Pitfalls 1 and 3) |
| P10 `fork`, early judge, bridge, late judge | the same fork | the rewritten `rm` was refused: "Permission to use Bash with command rm sneaky has been denied." |
| P11 `agenthook agent` | an agent hook's child | with the gate, no plugin hook ran in it, and the verdict still blocked the main call |
| P12 `agenthook prompt` | plugin agent with a `prompt` hook on `SubagentStop` | the child made the model request itself, the first verdict sent it back, the second let it end |
| P13 `FCH_THROW` | the entry throws at load | launch failed: "Required child extension failed to load: ...child-hooks.ts: Failed to load extension: ..." |
| P14 `FCH_CEIL` | a ceiling with `denyExtensions: true` | launch refused: "Capability ceiling from probe denies extensions but this host requires: pi-claude-marketplace." |

Not run: HTTP and `mcp_tool` hooks in a child, async hooks and their processes, `once`, a timeout, abort or detach during a run, `/new` and `/reload` while a child runs, an untrusted project, shared scope roots, a limit of 8 continuations, and anything on pi-subagents 0.91.0.

## Question 1: does the lane work, and in what order

Yes (P1, P2, P9 to P12). Pi's runner decides the order `[VERIFIED: node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/runner.js, emitToolCall and emitToolResult, read this session]`:

- `tool_call` handlers run in extension load order, then in registration order. They get the same mutable event, so a later handler sees an earlier handler's change. The first `block` stops the chain. A handler that throws is not caught there, so the call fails: this fails closed.
- `tool_result` handlers chain their results, and a throw is reported and skipped.
- `before_agent_start` collects the messages of all handlers.

pi-subagents loads `subagentOnlyExtensions` before the required ones `[VERIFIED: pi-subagents 0.89.2 src/runs/shared/child-tool-plan.js:301-318]`: `const extensionArgs = [...new Set([...ordinaryExtensionArgs, ...requiredExtensions.map(({ path }) => path)])];`. So in a fork, all handlers of `fork-child.ts` come before those of a separate entry. Then the only limit check runs before the hooks, and a hook can rewrite an allowed call into a forbidden one (P9). In a fork, one file must register all three in this order:

1. the early judge, on the model's own input,
2. the hooks bridge,
3. the late judge, on the input that the hooks left.

That is the main session's order (D-RG5-03).

## Question 2: what the child needs

The child gets its own copy of the modules, because Pi loads extension modules without a module cache. `globalThis`, `process.env` and the working directory are shared. In the child, `mode` is `print`, `hasUI` is false, the session start reason is `startup`, the shutdown reason is `quit`, and `isProjectTrusted()` gave `true` for a trusted project (P1).

### Designs compared

| | A. The entry imports the bridge | B. The entry calls a factory of the main session | C. The main session hands over a routing snapshot |
| --- | --- | --- | --- |
| Code | the child's own module copy | the main session's modules, a new `HooksRuntime` | a new dispatcher in the child |
| Cost per child | 269 ms for the bridge alone, 3.6 s on a cold cache (one measurement each, jiti with a file cache) | 5.5 to 10.5 ms measured in 8 children | not measured |
| Version skew after an update | the child can run newer code than the main session | none | possible |
| Trust, roots, routing | read from disk, as a background child does | the same code, the same reads | as old as the snapshot |
| Main session's state | separate modules | a separate runtime object; module-level state is shared (see below) | separate |
| Extra gain | works without the main session | can pass the main session's id, its session file and its event bus | none |
| Risk | slow, and a larger graph that can throw inside a required extension | the slot must be checked before use | a second dispatcher, which CONTEXT.md refuses |

**Use B.** If the slot is missing or has another shape, the entry returns and the main session observes as today.

ARCHITECTURE.md says that the hooks state "lives in `createHooksRuntime`". A search for module-level `let` and `new Map/Set/WeakMap/WeakSet` under `bridges/hooks/` found three constant sets and no mutable state. The search does not see an object literal or a closure that holds state, and no run tested async hooks.

### Every reader of the child marker

`isSubagentChild(process.env)` is false in a foreground child, so each site below behaves as a main session today. Replace the reads in `bridges/hooks/` by a session kind on the runtime (`main`, `background-child`, `foreground-child`), given once by the composition root.

| Site | Today | A foreground child needs |
| --- | --- | --- |
| `bridges/hooks/event-router.ts:249` | `return !isSubagentChild(process.env) \|\| CHILD_EVENT_POLICY[event] === "dispatch";` | the child policy: `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `PreCompact`, `PostCompact`, `UserPromptExpansion`, `PostModelSwitch` and `Notification` stay out |
| `bridges/hooks/event-router.ts:1773` | ends the in-memory children at shutdown | yes: end this runtime's own async hook processes |
| `bridges/hooks/runtime.ts:129, 431, 507` | the `backgroundChild` flag | replace by the kind |
| `bridges/hooks/runtime.ts:774, 787` | identity is `{ kind: "main" }` outside a child | the child's identity |
| `bridges/hooks/async-rewake/registry.ts:343` | a child's process table has its own owner | the child's owner. Its `ownerPid` is the main Pi |
| `bridges/hooks/async-rewake/registry.ts:904` | no orphan reap in a child | no reap |
| `bridges/hooks/dispatch-agent.ts:102`, `dispatch.ts:465` | agent hooks are skipped | the same (D-RG13-04) |
| `index.ts:191, 211`; `orchestrators/reconcile/load.ts:413`; `orchestrators/reconcile/option-withhold.ts:109`; `orchestrators/mcp/agent-grants-step.ts:100`; `orchestrators/fork/run-fork.ts:592` | main factory only | nothing: `index.ts` never loads in a foreground child |
| `fork-child.ts:84` | tells the two fork lanes apart | nothing |

`[VERIFIED: grep of extensions/pi-claude-marketplace this session, and each bridge site read]`

The factory must also leave out for a child: the sweep of saved hook output and the project orphan reap at registration, the idle clock, the typed expansion resolver, the late `SessionStart` ledger, and the skill hook replay.

### Identity

- `agent_id` is the child's session id. `agent_type` is the name in pi-subagents' `<active_agent>` tag. For a fork it must be Claude Code's name, not `general-purpose-fork-d359ebe0` (seen in P9). `createHooksRuntime` already has `claudeAgent` for this: `agentType: claudeAgent ?? agentType`. The launch must carry the name.
- The root session: `resolveChildRootSession` works with the header's `parentSession` alone when that file exists. It does not exist yet when a typed fork is the session's first prompt (`exists: false` in the last fork run), because Pi writes the file late. Then every hook named the child as its session. The main session knows both values, so its factory must pass its id and session file, and the child must use them when the header's `parentSession` equals that file. Another parent file means a nested child, which keeps the one-hop rule.

### Hazards of the shared process

| Hazard | Finding |
| --- | --- |
| `process.env` | the hook environment is an object for each process, and the hooks code does not write `process.env` `[VERIFIED: bridges/hooks/hook-env.ts read]`. Add a scenario that compares the environment before and after a child |
| `CLAUDE_ENV_FILE` | only on `SessionStart`, which a child does not run |
| `CLAUDE_PID` | the main Pi's pid, which is true for an in-process child |
| Async hooks | a new runtime has its own table. At shutdown the child ends its own processes, as a background child does. Claude Code keeps them; the difference exists today for background children |
| `session_shutdown` | the child's bridge touches its own runtime. After each child, the main session's `PostToolUse` and `Stop` still ran (all runs) |
| `/reload`, `/new` during a child | the slot belongs to the old load. The factory must check the generation and then do nothing. Not run |
| Model switches | suppressed by the event policy. The bridge of a child gets no own-switch mark; `model_select` runs no hook |
| Skill hooks | Claude Code does not run the hooks of a skill that is active in the parent (`docs/research/claude-skill-hooks.md:54`, D-RG10-01). A new runtime holds no skill shares, so this is right without code. So no `once` state exists in a child |
| Prompt hooks | work with the child's own model registry (P12). Where `pi.appendUsage` puts the cost in the parent's totals was not checked |
| HTTP hooks | same code as a background child. Not run |
| `mcp_tool` hooks | they call pi-mcp-adapter over `pi.events`. The child has its own event bus, and no adapter is loaded there, so the hook would be skipped as unanswered. Design B can pass the main session's bus. **Recommended**, because otherwise these hooks change from running (as observer today) to not running, which is a regression of `features/hook/mcp-tool-sessions.feature:256` |
| Notices | the child has no UI, so `notifyHookNotice` shows nothing. A background child has the same gap. Pass a notifier of the main session or document it |
| Agent hooks | skipped in the child. They were not run for a child before either |

## Question 3: which children can load the entry

| Children | Way | Verdict |
| --- | --- | --- |
| (a) Waiting fork | `fork-child.ts` calls the factory. The registry loads `child-hooks.ts` in the same child, so that entry must stand aside | works (P10). The two files see each other on the child's own event bus: `pi.events.emit` of a claim, which `fork-child.ts` answers |
| (b) Plugin agent | registry | works for every agent file, also those of an earlier version. In the background, the whole extension loads and the entry returns at `PI_SUBAGENT_CHILD === "1"`: no double run (P8) |
| (b') Plugin agent through `subagentOnlyExtensions` | not needed | it would need a rewrite of all agent files at a load, and it stores an absolute path that breaks when the package moves. pi-subagents only reports a missing file, so the hooks would stop without a message |
| (c) In-process children of `workflow`, `tasks`, `chain` | registry | works, foreground and background workflow (P4, P5) |
| (d) Agents that no plugin installed | registry | works (P3) |
| (e) pi-dynamic-workflows 3.15.0 | none | its loader sets `noExtensions: true` and adds only paths that the user lists in `providerMiddlewareExtensions` of `~/.pi/workflows/settings.json` `[VERIFIED: src/agent.ts:988-996]`. It does not read the registry. Document the limit |
| (f) Agent hook's child | must run none | it loads `fork-child.ts`, whose launch must say "no hooks" (P11) |

### Ways compared for (d)

| Way | Judgment |
| --- | --- |
| **The required-extension registry on `globalThis`** | the best. It is keyed by a public `Symbol.for` name, and the effect is documented in pi-subagents' `docs/agents.md`, "Required host extensions". The registry file did not change between 0.89.2 and 0.91.0 `[VERIFIED: git diff v0.89.2 origin/main in the local clone, no difference]`. The symbol itself is not documented |
| Import `registerRequiredChildExtensions` from `pi-subagents/required-child-extensions` | the documented call. But pi-subagents is an optional peer in another folder, so a plain import does not resolve reliably, CONTEXT.md refuses an import, and the call throws when the session has a registration |
| Rewrite the `subagent` call's input | no input field takes extension paths for one call (`[ASSUMED]` from the fields read, not from a search of every field). It also misses RPC, `/run` and scheduled starts |
| Runtime agent registration | replaces or shadows the user's agent. No |
| Settings or a user's agent file | changes the user's file. No |
| Event bus requests | there is none for this |

### Rules for the registry adapter

`[VERIFIED: pi-subagents 0.89.2 src/shared/required-child-extensions.js:46-75]`: `const key = Symbol.for("pi-subagents.required-child-extensions.v1");`, `const created = { version: 1, bySession: new Map() };`, and a second registration throws "Required child extensions are already registered for session ...; dispose them first.".

1. Touch it only when its shape is exactly `{ version: 1, bySession: Map }`, or create that shape when it is absent.
2. Keep the entries of another host: store a new frozen array with theirs first and ours last. An entry has only `id` and `path`. The path is the real path of an existing file. At most 32 entries.
3. Register late. An official call by another host for the same session throws after ours. So register after the `session_start` handlers, at `resources_discover`, and check again at each `subagent` tool call and before a fork or an agent hook starts.
4. At the same checks, withdraw our entry when the file is gone (a package update) or a ceiling of the session denies extensions. The ceilings are in `Symbol.for("pi-subagents.capability-ceiling.v1")`, a `Map` of session id to a `Map` of `{ source, ceiling }`, and `ceiling.denyExtensions` is the flag. A ceiling of an unknown shape counts as denying.
5. At `session_shutdown`, take only our entry out. Put back the other host's own array object when nothing else changed, because its `dispose()` compares by identity.
6. Every failure means "not registered" plus one debug line. Never a throw.

One race stays: a ceiling set between the check and the launch refuses that launch with the P14 message. It is visible, and the next call works.

## Question 4: the handshake

### State

One slot on `globalThis`, `Symbol.for("pi-claude-marketplace.child-hooks.v1")`, holds `{ version: 1, attach, children }`. Each reader checks the shape. `children` is a map by child session id with three marks: `ready`, `started`, `ended`. It is bounded, and an entry goes when the main session settles the child or the child shuts down and its result was seen.

| Mark | Set by the child | Meaning |
| --- | --- | --- |
| `ready` | in `session_start`, after the bridge registered and its hooks hydrated | the lane runs its own events |
| `started` | when its `SubagentStart` lane begins | the observer runs no start |
| `ended` | when it runs `SubagentStop` or `StopFailure` to an end that does not continue | the observer runs no end |

The timing is safe: in every run, `child.session_start` came 230 to 610 ms before the observer first read the child's session header.

### The observer

`subagent-lifecycle.ts` has three decision points, `runStart`, `stop` and `fail`, and the single, workflow and background workflow paths all pass through them. Each asks the slot by `agentId` first.

| Case | What runs |
| --- | --- |
| `ready` child, normal end | the child runs start and end; the main session runs nothing |
| No mark: entry not registered, denied, slot missing, malformed registry | the main session observes as today |
| Entry fails to load | pi-subagents fails the launch (P13), so no child exists. The factory call must therefore be inside a try/catch that turns the failure into "no mark" |
| The bridge fails after `ready` | the child still holds the mark; the bridge itself logs and swallows failures (NFR-2). Set `ready` last |
| Model call fails | the child runs `StopFailure` and sets `ended`; the observer stays out (P7 shows the double run without it) |
| Failed result, `ready`, no `ended` (time limit, crash, tool budget) | the main session runs `StopFailure` once, as today |
| Stopped or aborted | neither side runs an end event, as documented today |
| Detached: moved to the background while it runs | it stays in Pi's process, so it runs its own `SubagentStop` at its real end. This closes the visible part of SAGAP-06 (`[ASSUMED]`, not run) |
| Header read shows a child, no mark yet, and the update shows no work | keep the claim open and ask again at the next update |
| Several prompts in one child (structured output retry, steer) | each settle runs `SubagentStop`, as in a background child |
| A start with no tool call (`/run`, RPC, another extension's delegation) | the child runs its own events, which nothing ran before. This closes the visible part of SAGAP-04 and SAGAP-07 for in-process children (`[ASSUMED]`, not run) |

### Forks

The fork runner calls `hooks.started` when the delegation answers, before any child session exists, with the request id as `agent_id`. P9 showed the result: `SubagentStart` and `SubagentStop` ran twice with two ids. The fork runner already has the right tool: `MarkWatch` reads the mark of `fork-child.ts` at the first update that shows work. Do the same for the hooks: let `fork-child.ts` leave a hooks mark under the fork's agent name, and hold the observer's start until the first update that shows work or the end. With the mark, the main session runs neither event. `agent_id` then is the child's session id, as for every other child, which changes one document line.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
| --- | --- | --- | --- |
| Reach every child | `platform/` (registry adapter) | `index.ts` | it is a protocol of another package on `globalThis` |
| Session kind and event policy | `bridges/hooks/` runtime | `index.ts` | the bridge decides which events run |
| Child lane | `bridges/hooks/` factory | `child-hooks.ts`, `fork-child.ts` | the entries stay thin; one dispatcher |
| Slot and marks | `shared/` or `platform/` leaf | bridge, orchestrators | both a bridge and `orchestrators/fork/` read it, and a bridge cannot import an orchestrator |
| Tool limits in a fork | `orchestrators/run-settings/`, `fork-child.ts` | none | must not depend on the hooks code |
| Observation | `bridges/hooks/subagent-lifecycle.ts` | `orchestrators/fork/run-fork.ts` | they own the decision points |

## Standard Stack

No new package. The phase uses the Pi extension API 1.9.1, pi-subagents 0.89.2 as an optional peer, and Node's own modules.

| Instead of | Could use | Tradeoff |
| --- | --- | --- |
| the registry on `globalThis` | the exported function of pi-subagents | the documented call, but an import that does not resolve reliably and a throw on a second registration |
| a factory on `globalThis` | importing the bridge in the child | independent of the main session, but about 270 ms for each child and possible version skew |

## Package Legitimacy Audit

None installed. No legitimacy check was needed.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
main session (index.ts)
  | puts factory + main id/file/bus -> slot on globalThis
  | adds child-hooks.ts            -> pi-subagents required-extension registry
  v
subagent call / fork / workflow / delegate
  |
  +-- background runner process: whole extension loads; child-hooks.ts returns at once
  |
  +-- in-process child
        |
        +-- fork or agent hook? -- yes --> fork-child.ts
        |                                   early judge -> [gate: launch allows hooks?]
        |                                   -> factory -> bridge -> late judge
        |                                   (child-hooks.ts sees the claim and returns)
        +-- no ------------------------> child-hooks.ts -> factory -> bridge
                                                  |
                                                  v
                       new HooksRuntime (kind foreground-child), child's pi
                       tool_call / tool_result / before_agent_start / agent_before_settle
                                                  |
                                                  v
                                 marks ready / started / ended in the slot
                                                  |
main observer (subagent-lifecycle, run-fork) <----+  mark? stand aside : observe as today
```

### Component Responsibilities

| File | Change |
| --- | --- |
| `extensions/pi-claude-marketplace/child-hooks.ts` (new) | the required entry: marker check, slot check, claim check, call the factory, never throw |
| `platform/required-child-extensions.ts` (new) | the registry and ceiling adapter |
| `shared/child-hooks-slot.ts` (new) | the slot's shape, checks and marks; takes the slot object as a defaulted parameter, as `fork-launch.ts` does |
| `bridges/hooks/child-lane.ts` (new) | builds the child runtime and registers the bridge |
| `bridges/hooks/{runtime,event-router,dispatch,dispatch-agent}.ts`, `async-rewake/registry.ts` | session kind instead of environment reads |
| `bridges/hooks/subagent-lifecycle.ts` | asks the slot in `runStart`, `stop`, `fail` |
| `orchestrators/fork/{fork-launch,run-fork,hook-guard}.ts`, `fork-child.ts` | launch carries the hooks permission and Claude's agent name; order; observer |
| `index.ts` | wiring |
| `.fallowrc.json` | `entry` and a zone for `child-hooks.ts`; package `files` already covers the folder |

The names are suggestions.

### Pattern 1: a gate that needs no change in the bridge

**What:** the launch of a fork is known only at `before_agent_start`, but Pi wants handlers at load. `fork-child.ts` gives the factory a `pi` whose `on` wraps each handler: it runs only when the launch that was read allows hooks. `session_start` runs without the gate, because it only hydrates.
**When:** in `fork-child.ts` only. An agent hook's launch has no permission, so its child runs none (FCH-09). A launch that does not read has none either.

### Pattern 2: a tiny required entry

**What:** the entry has no import that can fail and no top-level work. It catches everything.

### Anti-Patterns to Avoid

- **A separate hooks entry beside `fork-child.ts` in a fork:** the limit bypass of P9.
- **`isSubagentChild(process.env)` for a new decision:** false in a foreground child.
- **Setting `PI_SUBAGENT_CHILD` for the child:** it is the main Pi's environment.
- **Standing aside because an entry was registered:** only a mark is proof.
- **Hydrating in the child with a guess about trust:** use the child's `ctx.isProjectTrusted()` and `scopeRootsRelation`, as the bridge's `session_start` does.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
| --- | --- | --- | --- |
| Hook dispatch in a child | a second dispatcher | `createHooksRuntime` and `registerHooksBridge` | matcher, `if`, dedupe, five handler types, output rules, continuation limit |
| Loading a file in every child | agent file rewrites | the required-extension registry | covers all agents, stores nothing |
| Fork proof of load | a new channel | `MarkWatch` and the launch slot of `fork-launch.ts` | tested, and it fails closed |
| Child identity | parsing in the entry | `activeAgentName`, `resolveChildRootSession`, `claudeAgent` | same fields as a background child |

## Runtime State Inventory

| Category | Items found | Action |
| --- | --- | --- |
| Stored data | generated agent files and `agents-index.json` of earlier versions | none: the registry design does not touch them |
| Live service config | none: no service is involved | none |
| OS-registered state | process tables of async hooks under the scope's folder, with `ownerPid` = the main Pi for a foreground child | confirm that the main reap leaves a live child's table alone |
| Secrets/env vars | none added; `PI_SUBAGENT_CHILD` is read only | none |
| Build artifacts | the package gets a new file. A running Pi keeps the old code after an update until `/reload` | the entry must accept a slot of another version and do nothing |

## Common Pitfalls

### Pitfall 1: a hook lifts a tool limit
**What goes wrong:** the judge accepts `echo plain`, a hook rewrites it to `rm sneaky`, and it runs (P9).
**How to avoid:** early judge, bridge, late judge in one file. Keep `REFUSE_ALL` in both judges while no launch was read. If the factory fails, both judges still stand.
**Warning sign:** a scenario that tests a block but no rewrite.

### Pitfall 2: the entry breaks every subagent
**What goes wrong:** a throw in a required extension fails each launch (P13), also those of the user's own agents. Before this phase, a defect here could not do that.
**How to avoid:** the try/catch, the file check at each launch, and an integration test with a slot that throws.

### Pitfall 3: a fork on the first prompt has no root session
**What goes wrong:** the main session file is not on disk, so `session_id` names the child.
**How to avoid:** pass the id and the file from the main session.
**Warning sign:** a test whose main session has an earlier turn passes.

### Pitfall 4: double end events
**What goes wrong:** P7 (failure) and P9 (fork).
**How to avoid:** record `ended`, and give the fork runner the same check.

### Pitfall 5: another host's registration
**What goes wrong:** registering at `session_start` makes a later official call throw in another extension.
**How to avoid:** rule 3 of the adapter.

### Pitfall 6: green tests that prove nothing
**What goes wrong:** the harness scenarios assert today's silence. A run where the entry did not load looks like the old behavior.
**How to avoid:** assert the child's `PreToolUse` with its identity, which only the child can produce.

## Code Examples

The factory call of the prototype (scratch code, it ran):

```typescript
// main session, index.ts
const runtime = createHooksRuntime({ inProcessChild: true });
await createHooksHydration(runtime, { loadState, readHooksJson, readMcpServerNames }).registerHooksBridge(
  childPi,
  { cwd, resolveTypedExpansion: () => Promise.resolve(undefined), isBackgroundRun },
);
```

The order in `fork-child.ts` (scratch code, it ran in P10 and P11):

```typescript
pi.on("tool_call", early);            // judge.early on the model's input, REFUSE_ALL without a launch
pi.on("before_agent_start", readLaunch);
try {
  await attach(gated(pi));            // handlers run only when the launch allows hooks
} catch { /* no mark; the main session observes */ }
pi.on("tool_call", late);             // judge.late on the input the hooks left
```

`inProcessChild` is the prototype's option name. The plan should use the session kind.

## State of the Art

| Old approach | Current approach | When changed | Impact |
| --- | --- | --- | --- |
| the main session observes a foreground child | the child runs its own hooks; observing is the fallback | this phase | start context and blocks work |
| `subagentOnlyExtensions` as the only known way into a child | the required-extension registry | in pi-subagents 0.89.2 and 0.91.0 | the drafts for SAGAP-01 lose most of their reason |

## Statements that must change

Documents:

- `docs/hooks-compatibility.md`: "Hooks in pi-subagents children" (lines 39 to 91, with the rows at 56 and 57, 65 and 89), the events row at 112, "Where the two events run" (384 to 416), "Forks of skills and commands" (about 418 to 426: `agent_id` is the request id; "In a waiting fork's child, no plugin hook runs"), the output section, the SAGAP-01, 04 and 06 items (461 to 471), 824 (HTTP hooks), 1019 (agent hooks: "A foreground child runs no plugin hooks"), 1218 (MCP tool hooks). The statement about skill hooks near 1540 stays true.
- `docs/skills-commands-compatibility.md`: 350 to 361 (what `fork-child.ts` does), and the rows near 471 and 513. Line 216, about tool limits in an in-process child of an ordinary agent, stays true; the new entry could carry those limits later, which is a separate item.
- `docs/agents-compatibility.md`: the reference to hooks at 113.
- `docs/research/claude-subagent-hooks.md`: 235, 236, 246, 257, 261. `docs/research/claude-forked-skills.md`: 180 and the "Not verified" list.
- `.planning/upstream/pi-subagents-hook-lifecycle.md` and `pi-subagents-child-lifecycle-events.md`: SAGAP-01, 02, 04, 06. The drafts stay unsent.
- `.planning/BACKLOG.md`: FGCHILDHOOK-01, SAGAP-01, 04, 06. FGCHILDHOOK-01 also holds MCP tools, which stay open.
- `.planning/codebase/ARCHITECTURE.md` (fork child entry, subagents, environment readers), `STACK.md`, `CONVENTIONS.md` (fallow entries), `CHANGELOG.md`. `README.md` only if it names the limit; no such sentence was found.
- `docs/output-catalog.md` only if a new visible text appears.

Scenarios that assert today's behavior:

- `features/plugin/subagent-child.feature`: the header (6, 7), 690 "A real foreground child of an ordinary agent runs no plugin hook for its tool calls", 723, 751, 795, 881 "An observed foreground child incurs no prompt evaluation". 561 is the model for the new foreground scenario. 817 (runner children) must stay green and unchanged.
- `features/skill/fork.feature`: 344 and 381 keep their events, but `agent id` becomes the child's session and the environment columns can change. 418 needs a second scenario with a rewriting hook.
- `features/hook/mcp-tool-sessions.feature:256`: its title says that the main session makes the call.
- `features/hook/agent-tool.feature`: 283, 314, 344, 385 (workflow in Pi's own process).
- `features/hook/agent-hooks.feature` and `agent-isolation.feature`: add that no plugin hook sees the check's child.
- Comments in `features/step_definitions/plugin/subagent-hooks.steps.ts` and `features/lib/real-subagent-child.ts` ("No hook shows the calls of a foreground child").

Unit and integration tests:

- `test/bridges/hooks/{runtime,event-router,subagent-lifecycle,observed-subagent,dispatch,dispatch-agent}.test.ts`, `test/bridges/hooks/async-rewake/registry.test.ts`: environment setups become the session kind.
- `test/fork-child.test.ts`, `test/index.test.ts`, `test/orchestrators/fork/{fork-launch,run-fork,hook-guard}.test.ts`.
- `test/integration/subagent-hook-ownership.test.ts`, `agent-hook-guard-conformance.test.ts`, `pi-subagents-child-launch-conformance.test.ts`.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
| --- | --- | --- | --- |
| A1 | A detached child stays in Pi's process and runs its own `SubagentStop` at its end | Question 4 | its stop event is lost, as today |
| A2 | Children that `/run`, RPC or another extension's delegation starts get the registered entry | Question 4 | they run no hooks, as today |
| A3 | No input field of `subagent` adds extension paths for one call | Question 3 | an unneeded alternative was missed |
| A4 | No module that the bridge imports outside `bridges/hooks/`, and no object literal inside it, holds mutable state that two runtimes would share (the search of `bridges/hooks/` found none) | Question 2 | the child could change the main session's hook state (FCH-08). Check it in plan 1 |
| A5 | A foreground child started inside a background runner child gets no hooks, because the marker is set in that process | Open Questions | a documented limit is wrong |
| A6 | A main orphan reap leaves the table of a running child alone | Runtime State | a live async hook of a child is killed at a reload |
| A7 | The behavior is the same on pi-subagents 0.91.0 (only the registry and ceiling sources were compared) | Question 3 | the canary would show it |

## Open Questions

1. **Should these hooks reach every child of the session, also those of the user's own agents?** Claude Code does it, FCH-06 asks for it, and P3 shows it. The risk is Pitfall 2. Recommendation: yes, with the adapter rules.
2. **A foreground child inside a background child.** The runner process has the marker, so the entry returns. Recommendation: keep it out and document it. It could be added by a mark that tells the runner child from its children.
3. **A nested child names the child that launched it, not the root** (P6, D-PG6-02). A background child does the same today. Keep it.
4. **Async hooks end with the child.** Claude Code lets them finish. The background child has the same limit. Keep it and document it.
5. **Notices of a child.** Recommendation: pass the main session's context for notices if it is small; else document it. It is Claude's discretion.

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
| --- | --- | --- | --- | --- |
| Node | all | yes | 26.15.1 (CI uses 24) | none |
| Pi | probes, cucumber | yes | 1.9.1 | none |
| pi-subagents | probes, cucumber | yes, in `node_modules/.cache/optional-peers` | 0.89.2 | none |
| pi-subagents source clone | reading 0.91.0 | yes | `origin/main` | none |

No missing dependency.

## Validation Architecture

### Test Framework

| Property | Value |
| --- | --- |
| Framework | `node:test`; cucumber for behavior |
| Config file | `cucumber.json`, `package.json` scripts |
| Quick run command | `node --test <changed test file>`, then `npm run test:cucumber:profile` limited to one feature file (see the `cucumber` skill) |
| Full suite command | `npm run check` |

A real-child scenario takes about 40 seconds on this machine.

### Phase Requirements to Test Map

| Req | Behavior | Type | Where | Exists |
| --- | --- | --- | --- | --- |
| FCH-01 | a foreground child's Bash is rewritten, its Read is refused, with identity | cucumber, real child | `features/plugin/subagent-child.feature` (replaces 690) | rewrite |
| FCH-02 | `PostToolUse` context and `PostToolUseFailure` reach the child's next request | cucumber, real child | same scenario or one beside it | new |
| FCH-03 | the start context is in the first request | cucumber, real child | copy of 561 for the foreground | new |
| FCH-04 | a block runs the child again; the ninth block ends it | cucumber for one block, unit for the limit | the same; `test/bridges/hooks/settle.test.ts` with a foreground runtime | new |
| FCH-05 | each event once: success, failure, chain, background workflow; observer when the entry is absent | cucumber 723, 751, 795; one new with a denying ceiling; unit cases for each row of the handshake table | `test/bridges/hooks/subagent-lifecycle.test.ts` | extend |
| FCH-06 | plugin agent, user's agent, `delegate`, waiting fork, workflow | cucumber: agent rows, `features/skill/fork.feature` | extend | extend |
| FCH-07 | a rewriting hook cannot pass a fork's limit; a throwing factory leaves the child running and limited | cucumber in `fork.feature`; `test/fork-child.test.ts` | extend | new |
| FCH-08 | environment, hook state and process table unchanged; untrusted project runs none; main hooks run after the child | unit with two runtimes; cucumber for trust | `test/bridges/hooks/child-lane.test.ts` | Wave 0 |
| FCH-09 | an agent hook's child runs no `PreToolUse` of the plugin | cucumber | `features/hook/agent-hooks.feature` | extend |
| FCH-10 | documents | review, `docs` links | none | manual: prose |

Integration conformance: a new `test/integration/required-child-extension-conformance.test.ts` registers through our adapter and reads it back with the installed pi-subagents' own functions, checks a second official registration, and checks the ceiling shape. The weekly canary then reports a change in a newer release.

### Sampling Rate

- **Per task commit:** the changed test files and the pre-commit hook.
- **Per wave merge:** `npm run check` on the combined tree (project rule).
- **Phase gate:** `npm run check`, then the changed feature files under both MCP profiles.

### Wave 0 Gaps

- [ ] `test/bridges/hooks/child-lane.test.ts`, `test/shared/child-hooks-slot.test.ts`, `test/platform/required-child-extensions.test.ts`, `test/child-hooks.test.ts`: created with their sources
- [ ] `test/integration/required-child-extension-conformance.test.ts`
- [ ] Harness: `withMainRun` or a wrapper in `features/lib/real-subagent-child.ts` that also writes a user's agent file, runs a waiting fork, and records provider requests of a fork
- [ ] `features/support/world.ts` names `fork-child.ts` by path; add the new entry only if a scenario loads it alone
- [ ] `test/child-hooks.test.ts` sits in no npm test script, as `test/fork-child.test.ts` today: only direct coverage runs it

## Security Domain

### Applicable ASVS Categories

| Category | Applies | Control |
| --- | --- | --- |
| V2 Authentication | no | none |
| V3 Session Management | no | none |
| V4 Access Control | yes | project trust, shared scope roots, tool limits that fail closed |
| V5 Input Validation | yes | shape checks of each `globalThis` slot and registry; `typebox` or plain guards, as `fork-launch.ts` |
| V6 Cryptography | no | none |

### Known Threat Patterns

| Pattern | STRIDE | Mitigation |
| --- | --- | --- |
| a hook rewrites an allowed call into a limited one | Elevation of privilege | the late judge after the bridge (P10) |
| a failed hooks entry lifts a limit | Elevation of privilege | both judges registered whatever the factory does; `REFUSE_ALL` without a launch |
| an untrusted project's hooks run in a child | Elevation of privilege | the child's own `isProjectTrusted()` and scope roots relation |
| a failing entry stops every subagent | Denial of service | catch all, check the file, withdraw on a ceiling |
| an agent hook starts itself | Denial of service | no permission in its launch |
| another extension writes the slot | Tampering, Spoofing | accepted as T-06-13 is: code in Pi's process can already do anything. A malformed slot means no hooks and an observing main session |
| a false `ready` mark hides events | Repudiation | set `ready` last; only the child's bridge writes it |

## Recommended split

The project's gate runs after each wave and includes cucumber, so each wave must be green. The order below keeps everything inactive until plan 5 publishes the factory and registers the entry in `index.ts`. Without a slot, the entry returns, the observer finds no mark, and `fork-child.ts` attaches nothing.

| Plan | Content | Owns | Needs |
| --- | --- | --- | --- |
| 1. Session kind | the kind instead of environment reads, the main session's id and file for the root session, its bus for MCP tool hooks, the child factory, a check of A4 | `bridges/hooks/{runtime,event-router,dispatch,dispatch-agent,mcp-tool-exec,child-lane}.ts`, `async-rewake/registry.ts`, their tests | none |
| 2. Reach | the slot, the registry adapter, the entry, the conformance test | `shared/child-hooks-slot.ts`, `platform/required-child-extensions.ts`, `child-hooks.ts`, `.fallowrc.json`, their tests | none; can run beside 1 |
| 3. Observer | the handshake in the three decision points, and the marks that the child sets | `bridges/hooks/{subagent-lifecycle,observed-subagent,settle,subagent-start}.ts`, their tests | 1, 2 |
| 4. Forks and agent hooks | order, gate, launch fields, fork observer | `fork-child.ts`, `orchestrators/fork/*`, their tests | 1, 2; can run beside 3 |
| 5. Switch on | wiring, and every scenario that changes with it, in one wave | `index.ts`, `test/index.test.ts`, `features/**`, the harness and the step file | 3, 4 |
| 6. Documents | the list above, changelog, backlog, drafts | `docs/`, `.planning/`, `CHANGELOG.md` | 5 |

`fallow` reports an export with no production consumer. For the exports that wait for plan 5, use the project's `ignoreExports` entries and let plan 5 remove them (see "Frozen exports" in CONVENTIONS.md).

## Sources

### Primary (HIGH confidence)

- 14 kinds of runs with real children (table "Runs")
- pi-subagents 0.89.2: `src/shared/required-child-extensions.js`, `src/runs/shared/{child-launch,child-tool-plan,capability-ceiling,child-session}.js`, `docs/agents.md` "Required host extensions"
- pi-subagents `origin/main` (0.91.0), local clone, read only
- Pi 1.9.1: `dist/core/extensions/{runner,loader}.js`, `dist/core/resource-loader.js`
- `@quintinshaw/pi-dynamic-workflows` 3.15.0 `src/agent.ts`
- This repository: the files named above; `docs/research/claude-skill-hooks.md` and `claude-subagent-hooks.md` for Claude Code's behavior

### Secondary and tertiary

- None. No web source was used.

## Metadata

**Confidence breakdown:**

- Reach and dispatch: HIGH - run in every kind of child, on 0.89.2 only
- Limits and order: HIGH - failure and fix both reproduced
- Handshake: MEDIUM - the ownership mark ran; the end mark, detach, abort, time limit and reload cases are design
- Pitfalls: HIGH - 1 to 4 reproduced; 5 read in code

**Research date:** 2026-12-24
**Valid until:** the next raise of the pi-subagents floor
