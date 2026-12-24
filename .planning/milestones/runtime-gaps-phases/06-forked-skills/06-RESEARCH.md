# Phase 6: Forked Skills - Research

**Researched:** 2026-12-16
**Domain:** Running a bridged skill or command with `context: fork` as a pi-subagents child, on Pi 1.9.1 and pi-subagents 0.89.2
**Confidence:** HIGH for the two lanes, their timing, the hooks, the child-only extension of a waiting fork, `extensionBindings` on RPC `spawn`, and the runtime-agent behavior (each proved in a sandboxed run this session); MEDIUM for the plan shape; LOW where marked `[ASSUMED]`
**Amended:** 2026-12-16, after the coordinator's follow-up on `extensionBindings`, `subagentOnlyExtensions`, and `registerRequiredChildExtensions` (runs bind, bind2, bind3; section "Follow-up answers A to F")

Placeholders used for machine paths:

| Placeholder | Meaning |
|---|---|
| `<ROOT>` | the repository checkout |
| `<EXT>` | `<ROOT>/extensions/pi-claude-marketplace`, read with `git show 8bbad3b5:` (the first Phase 5 commit on top of `13982c90`) |
| `<PI>` | `<ROOT>/node_modules/@earendil-works/pi-coding-agent/dist` (Pi 1.9.1) |
| `<TUI>` | `<ROOT>/node_modules/@earendil-works/pi-tui/dist` |
| `<SUBAGENTS>` | `<ROOT>/node_modules/.cache/optional-peers/node_modules/pi-subagents` (0.89.2) |
| `<SCRATCH>` | the session scratch directory that holds the probe rig (`06-research/rig/`) and its logs (`06-research/runs/`) |

Evidence tags: `[VERIFIED: file:lines]` = read this session, value quoted beside it; `[PROBE <run>]` = a sandboxed Pi run of this session (table "Probe evidence"); `[UPSTREAM-PROBE]` = proved in `06-UPSTREAM-PROBE.md`, not redone; `[CITED: doc]`; `[ASSUMED]`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

#### Upstream evidence

- `06-UPSTREAM-PROBE.md` holds ten sandboxed runs of Claude Code 2.1.348 and three of Pi 1.9.1 with pi-subagents 0.89.2. One plan task copies it to `docs/research/claude-forked-skills.md`, with the versions and the date.
- No scenario pins an item of its "Not verified" list.

#### What forks (D-RG6-01; FMRUN-04)

- Only the exact value `context: fork`. It counts for a typed skill, a typed command, and a skill or command that the model starts.
- The child gets the body as its task, with the arguments and variables filled in as for an inline run. For a skill, `Base directory for this skill: <dir>` and a blank line come first. A command's body has no such line. `${CLAUDE_SESSION_ID}` is the main session's id.
- The child sees nothing of the conversation: pi-subagents' `context: "fresh"`, not its `"fork"`.

#### Background and foreground (D-RG6-02; FMRUN-04)

- In the terminal and in RPC mode, a fork runs in the background by default, and `background: false` makes it wait. The values that count as false are `false`, `"false"`, and `no`.
- In print and JSON mode, a fork always waits, as in Claude Code's `-p`. `ctx.mode` tells the modes apart; the probe file says that nothing does, and it is wrong there.
- A second start of a skill whose fork still runs waits, as in Claude Code.
- A waiting typed fork starts no model turn. Its result is shown to the user and is in the conversation for the next model call, together with the typed line. In print and JSON mode, the result must reach the output through the sanctioned channel (IL-2).
- A background fork shows that it runs, and its end wakes the model through pi-subagents' own completion notice. The wording is pi-subagents', not Claude Code's: a named difference.

#### The agent (D-RG6-03; FMRUN-04)

- `agent: <plugin>:<agent>` is an installed plugin agent, by the name that pi-subagents knows it by.
- No `agent`, `general-purpose`, an unknown name, and a plugin's agent without its prefix all run as `general-purpose`, with one debug line, as in Claude Code. `general-purpose` is pi-subagents' `delegate`.
- `Explore` and `Plan` are read-only agents with the tools `read, grep, find, ls, bash`, which this extension registers with pi-subagents at run time, with short prompts of its own. Claude Code's prompts are not copied. If the research finds that a runtime agent does not work in one of the lanes, the fallback is `scout`, with its `write` tool named as a difference.
- The two subagent hook events name the agent by Claude Code's name: `general-purpose`, `Explore`, `Plan`, or `<plugin>:<agent>`.

#### The settings that a fork passes on (D-RG6-04; FMRUN-04, FMRUN-01, FMRUN-02)

- The skill's `effort` wins over the agent's. The words are those of D-RG5-02.
- The skill's `disallowed-tools` hold in the child where this extension runs in it. The main session gets neither setting from a fork.
- `allowed-tools` does nothing, as in Claude Code, where it does not narrow the agent's tools.

#### Without pi-subagents (D-RG6-05; FMRUN-04)

- The body runs in the main session, like a skill with no `context`, with its Phase 5 settings, and one notice says so.
- "Loaded" means that pi-subagents answers on its event bus, not that a tool named `subagent` exists.

#### Depth (D-RG6-06; HTYP-08)

- A fork starts only from a session that is not itself a pi-subagents child. Inside a child, pi-subagents has no listener, so no fork can start there: the body runs inline in that child, with a notice. A chain of forks therefore ends at one level.
- Claude Code has no limit here: two skills that start each other ran to 643 levels. The requirement asks for a limit, so this difference is wanted.
- The marker is `PI_SUBAGENT_CHILD`, which the code reads already (D-MB-12).
- A skill that is started again inside its own fork gets Claude Code's refusal text when the code can tell.

#### Install (D-RG6-07; FMRUN-08 in part, amends D-CF1-05)

- `context`, `agent`, and `background` leave the list of dropped fields. `context: fork` on a plugin marks the row `{requires pi-subagents}` when the companion is missing, as the hooks of D-RG4 do, because the skill then runs in another way.
- A `context` value other than `fork` is named at install, like the effort value of D-RG5-06, if that fits the existing function.

#### Questions for the research

- **R-Q1, a better foreground lane.** A child of a delegation runs in pi's process and loads no extension, so it has no plugin MCP tools, no plugin hooks, and no tool limits. Can a waiting fork instead be a background run (RPC `spawn`) whose end this extension awaits (`subagent:async-complete`, the run's `status.json`), so that the child has all of them? Can pi-subagents' completion notice be kept from waking the model for such a run (an option of the spawn, a field of the notice, a `consume` or `ack` on the bus, Pi's `message` or `context` events)? Compare both lanes: what the child has, the delay, cancellation, the two subagent events, the limits, print mode. Recommend one.
- **R-Q2, a fork that the model starts.** Can `run_plugin_command` await a fork from its `execute`, with the abort signal as cancellation? Can the read of a staged `SKILL.md` do it in `tool_result`, and what does the model then see in place of the file? In the background, the tool result says that the fork was launched.
- **R-Q3, stopping.** How can the user stop a waiting typed fork in the terminal (a terminal input listener, a status line, a shortcut)? What does Pi show while an `input` handler waits, and what can the extension show (a status, a working message)?
- **R-Q4, the result in the conversation.** `pi.sendMessage` with no turn in each mode; a renderer; the typed line, which Pi does not record for a handled input; print and JSON output; a session that holds nothing else yet.
- **R-Q5, hooks.** Does the child's own lane (HEVT-05, HEVT-06) run in an RPC child? If the foreground lane stays a delegation: how does the observer of Phase 4 follow it? In Claude Code, the main `Stop` hooks run after a waiting typed fork, with the fork's result as `last_assistant_message`. What would it take here, and what does a block do?
- **R-Q6, runtime agents.** Names, case, collisions with a user's own agents, each lane, `/reload`, and the second load of the extension in a child.
- **R-Q7, the limits of a background child.** Phase 5 carries them in `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, which a runner copies at its start. When exactly does an RPC `spawn` read the environment, so that the variable can be set for one launch only, also while another run with limits is open?
- **R-Q8, failures.** A child that fails, has no text, or times out, and a `spawn` that pi-subagents refuses (its depth limit, its spawn budget): the texts for the user and the model, from Claude Code where they were probed.

#### Decisions with an ID

All are settled autonomously and wait for the maintainer's review: D-RG6-01 to D-RG6-07, as named in the headings above.

### Claude's Discretion

CONTEXT.md has no "Claude's Discretion" section. The planner's freedom is what D-RG6-01 to D-RG6-07 leave open: module placement, names of new types, and the split into plans.

### Deferred Ideas (OUT OF SCOPE)

- A fork's `model`: Phase 7.
- A deeper chain, if a hook's child needs one: Phase 13.

Also out of this phase (CONTEXT.md "Phase Boundary"): any change or request to Pi (D-RG-02); a gap in pi-subagents may be named with a drafted request (backlog entries SAGAP-08 and up), nothing is sent; `model` in the frontmatter of a fork (Phase 7); `hooks` in the frontmatter (Phase 10), and children that a hook starts (Phase 13); agents in a project's `.claude/agents/`.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FMRUN-04 | With pi-subagents loaded, a skill with `context: fork` runs its body as the task of a child of the type that `agent` names. The child runs in the background by default, and `background: false` waits for its result in the same run. The built-in type names (`Explore`, `Plan`, `general-purpose`) follow a recorded mapping, per discuss. Without pi-subagents, the body runs in the main session and a notice says so. | Two lanes proved (structured delegation waits with no model turn; RPC `spawn` runs in the background and pi-subagents wakes the model) `[PROBE full]`; `ping` answers in one microtask for "loaded" `[PROBE full]`; runtime agents work in both lanes `[PROBE rt]`, one per fork with `thinking` and, for a waiting fork, a child entry that applies `disallowed-tools` `[PROBE bind]` (Patterns 4, 9, 10); `extensionBindings` carries a background fork's launch `[PROBE bind]` (Pattern 5); agent mapping and fallbacks (Patterns 2, 4); install changes (Pattern 8). |
| HTYP-08 | A child session that a hook or a skill starts cannot start further children without limit. The child carries a marker, and a recorded depth limit stops the chain with a notice. | A foreground child loads no ambient extension, so it cannot fork `[PROBE full]` (no hook or extension event in the child); the child entry of a waiting fork registers no start point (Pattern 9); a runner child carries `PI_SUBAGENT_CHILD=1` `[PROBE full]` and reads it through `isSubagentChild` (Pattern 6); the bindings name the forked skill, so its own re-start gets Claude Code's refusal (Pattern 6). |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- Upstream parity is the default. A divergence needs a recorded decision ID or a Pi capability gap. Each named difference below cites one.
- No change or request to Pi (D-RG-02). pi-subagents is a soft dependency and is never imported: its event names are string literals (`platform/subagent-child.ts` header states this rule).
- Output: one sanctioned transport per mode. `tui`/`print` use `ctx.ui.notify` through `shared/notification-dispatch.ts`; `json`/`rpc` use `pi.appendEntry`. No `process.stdout`/`process.stderr`, no `console.*` except the env-gated debug log (IL-2, OBS-01). `pi.sendMessage` of a custom message is a conversation entry, not a notice.
- No Pi process restart may be needed (NFR-2): every Pi event handler catches and debug-logs its own failure.
- Architecture: edge → orchestrators → {bridges, domain, transaction, persistence} → {platform, shared}. `edge` may not import `bridges/hooks`; `index.ts` may (`.fallowrc.json` boundaries). `platform` imports `shared` only.
- Disk writes atomic and inside the containment roots (NFR-1, NFR-10). This phase writes no new file outside the session file (custom entries) and the existing install outputs.
- Quality gate: `npm run check` (typecheck, ESLint with sonarjs cognitive complexity 15, fallow health/dupes/dead-code, Prettier, pairing, unit, integration, cucumber both profiles, 100% direct coverage per pair). Every user-visible change ships with a cucumber scenario that fails without it.
- Comments and test titles cite decision IDs, never phase or plan numbers.
- Tests use the hermetic home (`scripts/isolated-pi-home.mjs`); never touch the real `~/.pi`.
- `state.json` generation: a new REQUIRED record field bumps `STATE_SCHEMA_VERSION` (GEN-05); an OPTIONAL additive field does not (the `resolvedSha` precedent).

## Summary

pi-subagents 0.89.2 gives an extension two ways to start a child, and they split along exactly the line D-RG6-02 draws. A structured delegation (`prompt-template:subagent:request`) runs the child in Pi's own process and answers on the bus when it ends; an `input` handler, a tool's `execute`, and a `tool_result` handler can each await it, and the main session runs no model turn `[PROBE full]`. An RPC `spawn` starts a detached runner process whose child loads the user's extensions, this one included, so the child has plugin hooks, tool limits, and the Claude Code subagent lane; but its end always wakes the main model through pi-subagents' completion notice, and nothing an extension may use turns that wake off `[PROBE full /pbgw]`, `[VERIFIED: <SUBAGENTS>/src/runs/background/notify.js:792]`. So R-Q1's answer is no: keep a delegation for the waiting fork and RPC `spawn` for the background fork, with a drafted request for a quiet spawn (SAGAP-08).

The follow-up removes the main cost of that choice. A delegation child loads no ambient extension, but it does load the extensions that its agent names in `subagentOnlyExtensions` `[CITED: <SUBAGENTS>/docs/agents.md:480,622]`. A runtime agent that this extension registers for one fork, under a name of its own, with `subagentOnlyExtensions` naming a small child entry file of ours, ran that file inside Pi's process for exactly that child: its `tool_call` handler blocked `bash` with our text, and `before_agent_start`, `tool_result`, `agent_end`, `agent_before_settle` (including a `continue: true` that made the child run once more), `agent_settled`, and `session_shutdown` all fired `[PROBE bind]`. The per-fork agent name, which the child reads from its `<active_agent name="…"/>` section, is the per-launch key: two forks at once, one with a limit and one without, kept apart `[PROBE bind /pfk2]`. The launch data travels through a `globalThis` registry of ours, because a `.ts` module is loaded fresh for each child (Pi loads extensions with `moduleCache: false`) and so shares no module state with the main session `[PROBE bind2]`, `[VERIFIED: <PI>/core/extensions/loader.js:508-509]`. So the waiting fork gets the skill's `disallowed-tools` through Phase 5's judge and keeps D-RG6-02's "no model turn". The structured delegation refuses `extensionBindings` (`Unsupported delegation field: extensionBindings.`) `[PROBE bind /pfkx]`, `[VERIFIED: <SUBAGENTS>/src/slash/delegation-request.js:4-20,54-56]`, but RPC `spawn` takes it as a top-level parameter, and the background child read it in its factory, its `session_start`, and later `[PROBE bind /pbgb]`. That replaces the environment window of Pattern 5: no write to the main `process.env`, no serialized launches.

Five findings change the design. (1) A runtime agent named like a user's own agent breaks every pi-subagents launch in the session, `delegate` included, so `Explore` and `Plan` must be registered under namespaced names `[PROBE collide]`. (2) pi-subagents drops a pending delegation without any answer when its session shuts down, so the waiting code must end its own wait on `session_shutdown` `[VERIFIED: <SUBAGENTS>/src/slash/prompt-template-bridge.js:364-376]`. (3) The runner copies the environment after the `spawn` emit returns and before the reply: a variable deleted right after `emit()` never reaches the child, one deleted at the reply does `[PROBE full /pbgs, /pbg]`; the follow-up makes this window unnecessary (top-level `extensionBindings`, Pattern 5). (4) In print mode, `ctx.ui.notify` is a no-op and `pi.sendMessage` prints nothing, so a waiting fork's result cannot reach stdout through a sanctioned channel `[VERIFIED: <PI>/core/extensions/runner.js:133-137]`, `[PROBE print]`; JSON mode prints the custom message as events `[PROBE json]`. (5) The child's subagent events name pi-subagents' agent (`delegate`, `pcm-explore`), so the Claude Code name must travel to the runner child with the launch (now in `extensionBindings`); Phase 5's variable cannot carry it, because its reader treats any other JSON shape as unreadable and refuses every tool call.

**Primary recommendation:** Build a small pi-subagents client in `platform/subagent-bus.ts` (ping, register and dispose a runtime agent, delegate, spawn with `extensionBindings`, async-complete), a pure fork plan in `domain/`, and a fork runner in `orchestrators/` that the four start points call. Run every fork as a runtime agent registered for that one fork (`thinking` carries the skill's effort; disposed at the end). A waiting fork's agent names a small child entry file in `subagentOnlyExtensions`, which applies the skill's `disallowed-tools` through Phase 5's judge, reading the launch from a `globalThis` registry of ours keyed by the per-fork agent name. A background fork passes its launch in top-level `extensionBindings`. Ship a tracer slice first: a typed skill with `background: false` that waits on a delegation and posts its result with no model turn; limits in the waiting child are their own plan.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Read `context`, `agent`, `background` and build the fork plan (task text, Claude agent name, pi-subagents agent, wait or not) | domain | — | Pure function of frontmatter, mode, and "is a child"; no I/O |
| Talk to pi-subagents (ping, delegation, spawn, completion, cancel, runtime-agent register) | platform (`subagent-bus.ts`) | — | One bus adapter, string-literal event names, typebox-checked replies; Phase 13 reuses it |
| Decide lane, run the fork, post the result, track running forks, apply the launch environment | orchestrators (new `orchestrators/fork/`) | platform | Holds the per-session state and calls bridges/hooks through injected callbacks |
| Typed start points (skill alias input, command input) | edge | orchestrators | Existing handlers branch on the plan and return `handled` |
| Model start points (`run_plugin_command` execute, `SKILL.md` read `tool_result`) | edge | orchestrators | Existing handlers await the runner |
| Subagent hook events for a delegation child, and main `Stop` after a waiting typed fork | bridges/hooks | entry (`index.ts` injects) | Edge cannot import bridges/hooks; `index.ts` passes the functions in |
| Claude agent name, same-skill refusal, and limits inside a runner child | orchestrators + bridges/hooks (child) | platform | Read once from `PI_SUBAGENT_EXTENSION_BINDINGS` (namespace `pi-claude-marketplace/1`) in the factory, under `PI_SUBAGENT_CHILD=1` |
| Per-fork runtime agent definition (copy of `delegate`'s fields, Explore, Plan, or a plugin agent's generated fields; `thinking`; `subagentOnlyExtensions` for a waiting fork) | orchestrators (fork) | domain (pure builder) | Built from data the main session holds; registered and disposed around one launch |
| Limits inside a waiting (delegation) child | the child entry file (new entry, loaded only by pi-subagents in a fork child) | orchestrators (Phase 5 judge, imported) | Reads the fork's launch from a `globalThis` registry keyed by the per-fork agent name; fails closed |
| Install warning lines and `{requires pi-subagents}` marker | domain (`invocation-frontmatter.ts`, `pi-subagents-need.ts`) | orchestrators, persistence | Existing install-line and marker owners |

## Probe Evidence (this session)

Rig: `<SCRATCH>/06-research/rig/` (`probe-ext.ts`, `driver.mjs`, `run.sh`, `print.sh`; for the follow-up `child-ext.ts`, the child entry probe, and `shared-state.mjs`/`shared-state-ts.ts`, two maps that both the main probe and the child entry import). Every run: `unshare -rnm` (loopback only), a namespace-local tmpfs over the operator's `~/.pi` and `~/.claude`, `env -i` with a temp `HOME` and `PI_CODING_AGENT_DIR`, `pi --offline --no-skills --no-context-files -e <SUBAGENTS>/bundle/index.js --model faux/faux-r`. The user settings list this extension (a copy of `git archive 13982c90`'s `extensions/` tree) and the probe extension, so a runner child loads both. The probe extension registers Pi's faux provider with a content-keyed player (a request whose text holds `[child-task` gets a `bash` call, then `child final text`; tags `[fail]`, `[empty]`, `[slow]`, `[notool]` change that), logs each model call with the tools the system messages add, each bus event and session event, and installs a plugin `demo@fx` (agent `pagent`, skill `fk` with `context: fork`, a hook recorder on eight events). No request left the machine; no model request reached any account.

| Run | What | Key result |
|---|---|---|
| full | RPC mode: `/pping`; `/pfk delegate`; a plain prompt; `/pfk demo:pagent`; `/pfk pagent`; `/pfk nosuchagent`; a tool whose `execute` awaits a delegation; a `read` whose `tool_result` awaits a delegation; `/pfk` with `[fail]`, `[empty]`; `/pfkc` (cancel at 600 ms); `/pbgs` (spawn, variable deleted right after emit); `/pbg demo:pagent` (variable deleted at the reply); `/pbgw` (spawn, then the input handler awaits `subagent:async-complete`) | below |
| rt | runtime agents `pcm-explore` and `Explore` registered by event, used in a delegation and an RPC spawn | both lanes run the runtime agent's prompt and tools |
| collide | same as rt, with a user agent file named `Explore` | every launch fails, `delegate` included |
| print, json | `-p "/pfk delegate"` and `--mode json "/pfk delegate"` (stdin from `/dev/null`) | delegation runs in both; print prints nothing; json prints the custom message |
| bind | runtime agents `pcm-fk-a`, `pcm-fk-b` (`tools: read, bash, write`, `excludeTools: write`, `thinking: high`, `model: faux/faux-t`, `subagentOnlyExtensions: [<SCRATCH>/06-research/rig/child-ext.ts]`); the main session puts `{block:["bash"]}` for an agent name into a shared map; delegations: limit from the map; with `extensionBindings` (refused); with `thinking: "low"`; with the agent's `thinking`; a settle `continue: true`; two at once (A blocked, B not); RPC `spawn` with top-level `extensionBindings`, then with `options.extensionBindings`; file agents `pfile` (with `subagentOnlyExtensions` in its frontmatter) and `pfile0` (without) | child entry loads in Pi's process per child and blocks with our text; bindings refused by the delegation, honored top-level by `spawn`, silently ignored under `options` |
| bind2 | the same map as a `.ts` module | the child sees the `.mjs` map's keys and an empty `.ts` map: a `.ts` module is evaluated again for each child |
| bind3 | `import.meta.url` in a Pi-loaded `.ts` extension; `registration.dispose()` then a delegation to the disposed name | `file:///…/probe-ext.ts`; `Unknown agent: pcm-fk-b. Did you mean 'pcm-fk-a'?` |

What the child entry saw (run bind):

| Fact | Waiting fork (delegation child) | Background fork (runner child) |
|---|---|---|
| Process | Pi's own pid; the entry's factory ran once per child (`globalLoads` 1 to 7) | the runner's pid; the settings extensions (this extension included) load too, after the child entry; the child entry's `bash` block ran first, so no `PreToolUse` hook ran for that call, while the run without a block ran `PreToolUse` and `PostToolUse` |
| `PI_SUBAGENT_CHILD` | absent | `"1"` |
| `PI_SUBAGENT_EXTENSION_BINDINGS` | absent (the delegation cannot carry it) | the canonical JSON, in the factory, `session_start`, and at `tool_call` |
| `PI_SUBAGENT_PARENT_SESSION` | absent | the main session id |
| `ctx.mode` / `ctx.hasUI` at `session_start` | `"print"` / `false` | `"print"` / `false` |
| Session id / file | its own id; `<sessions>/<cwd dir>/<parent session file stem>/<runId>/run-0/session.jsonl` | its own id; the same nesting under the async id |
| Agent name | `<active_agent name="pcm-fk-a"/>` at the start of the system prompt in `before_agent_start` | the same |
| Main session's `globalThis` | visible (`mainMark: "main-was-here"`) | not visible (another process) |
| A `.mjs` module the main session imported | the same instance | another instance |
| A `.ts` module the main session imported | a new, empty instance `[PROBE bind2]` | another instance |
| `tool_call` block | `{ block: true, reason }`; the model's next call got `probe child ext blocked bash` as the tool result | the same |
| Effort | `thinking` of the definition reached the call (`reasoning: "high"`); the delegation's `thinking: "low"` overrode it; the response reports `model: "faux/faux-t:high"` | `thinking` of the definition reached the call (`reasoning: "high"`) |
| `excludeTools: write` with `tools: read, bash, write` | tools `read, bash, contact_supervisor` | the same |

Timings with the faux provider: a delegation returned in 184-357 ms (137-557 ms with the child entry); an RPC `spawn` reply in 17-101 ms; a runner child's first model call came 3.3-3.5 s after the reply; `subagent:async-complete` came 0.3-0.4 s after the child's last call `[PROBE full, rt]`.

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.9.1 (peer `>=1.9.1`) | `input`/`tool_result`/`session_shutdown` events, `pi.sendMessage`, `pi.registerMessageRenderer`, `ctx.mode`, `ctx.ui.onTerminalInput`, `ctx.ui.setStatus` | Already the host API; no new import |
| `pi-subagents` | 0.89.2 (optional peer `>=0.89.2`) | structured delegation, RPC `spawn`/`ping`/`stop` (with top-level `extensionBindings`), runtime agent registration with `subagentOnlyExtensions`/`thinking`/`excludeTools` and `dispose()`, `subagent:async-complete` | Already the subagent companion; reached only through `pi.events` string literals, never imported |
| `typebox` | existing | validate every bus reply before use | Existing validation library (`subagent-bus.ts` already uses it) |

### Supporting

None. No new package.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Delegation for a waiting fork | RPC `spawn` + await `subagent:async-complete` | Child gets hooks and limits, but pi-subagents' notice always starts a model turn (violates D-RG6-02) `[PROBE full /pbgw]` |
| Delegation for a waiting fork | RPC `spawn` + the shared `Symbol.for("pi.idle-wake.v1")` reservation | Documented for another extension's wake that is already starting; used to suppress a wake, it leaves pi-subagents' notice (with its "Parent action" line) in the conversation next to our result `[CITED: <SUBAGENTS>/docs/extension-api.md:664]`, `[VERIFIED: <SUBAGENTS>/src/shared/parent-wake.js:36-45]`. Do not use |
| Runtime agents for Explore/Plan | pi-subagents' builtin `scout` | Fallback only; `scout` has `write` (D-RG6-03) |

**Installation:** none.

**Version verification:** `pi-subagents` 0.89.2 and Pi 1.9.1 read from the installed copies (`<SUBAGENTS>/package.json`, `<ROOT>/node_modules/@earendil-works/pi-coding-agent/package.json`) `[VERIFIED: installed packages]`.

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | No package is installed by this phase |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
 typed line ──► Pi input chain ──► hooks bridge input (UserPromptSubmit, UserPromptExpansion)
                                   │
                                   ▼
                skill-alias / command input handler ── fill body (Phase 5 fill) ──► fork plan (domain)
                                   │                                        │
                    plan: inline ◄─┤ (no fork, no pi-subagents, in a child) │
                   (transform +    │                                        ▼
                    notice)        │                        lane = wait?  (print/json, background:false,
                                   │                                       same skill already running)
                                   ▼
            ┌───────────── wait ──────────────┐            ┌────────── background ───────────┐
            │ register per-fork agent (+child │            │ register per-fork agent          │
            │   entry), registry.set(launch)  │            │                                  │
            │ SubagentStart (main, observer)  │            │ RPC spawn + extensionBindings ──►│
            │ delegation request ──► pi-subagents         │   runner process; reply: async id│
            │   in-process child: child entry │            │                                  │
            │   only (limits via Phase 5 judge)            │                                  │
            │ ◄── response (or cancel/        │            │ child loads this extension:      │
            │      shutdown/timeout)          │            │   SubagentStart/Stop own lane    │
            │ SubagentStop / StopFailure      │            │   tool limits, effort, refusal   │
            │ sendMessage(result + typed line)│            │ launch row (sendMessage, no turn)│
            │ main Stop (no turn)             │            │ end: pi-subagents notice wakes   │
            │ finally: registry.delete,       │            │      the model (main Stop runs); │
            │   dispose()                     │            │      dispose() at async-complete │
            └──────────── handled ────────────┘            │                                  │
                                                           └──────────── handled ────────────┘

 model ──► run_plugin_command execute ─┐
 model ──► read SKILL.md  tool_result ─┴─► same plan and lanes; the tool result text holds the
                                           fork result (wait) or the launch text (background)
```

### Recommended Project Structure

```text
extensions/pi-claude-marketplace/
├── domain/fork-plan.ts                 # pure: context/agent/background → plan; task text; Claude ↔ pi-subagents agent names
├── domain/invocation-frontmatter.ts    # (changed) drop agent/context/background from the dropped list; non-fork context line
├── platform/subagent-bus.ts            # (extended) ping, delegate, cancel, spawn, async-complete, register runtime agent
├── domain/fork-agent.ts                # pure: per-fork runtime agent definition (delegate copy, Explore, Plan, plugin agent copy)
├── orchestrators/fork/run-fork.ts      # lane choice, running-fork table, result texts, register/dispose the per-fork agent
├── orchestrators/fork/fork-launch.ts   # the launch: bindings JSON (background), globalThis registry (waiting), readers for both children
├── fork-child.ts                       # NEW ENTRY, loaded only through subagentOnlyExtensions in a waiting fork's child:
│                                       #   reads its launch by agent name, applies Phase 5's judge, fails closed
│                                       #   [ASSUMED name; not in package.json pi.extensions; a fallow entry]
├── edge/skill-aliases.ts               # (changed) branch on the plan
├── edge/command-invocation.ts          # (changed) branch on the plan
├── edge/command-tool.ts                # (changed) execute awaits or launches
├── edge/skill-read.ts                  # (changed) tool_result awaits or launches
├── edge/fork-wait-ui.ts                # Escape listener + status while a typed fork waits
└── index.ts                            # wires the bus client, the fork runner, and the hook callbacks
```

### Pattern 1: Two lanes, chosen by mode and `background`

**What:** `wait` when `ctx.mode` is `print` or `json`, when `background` is `false`, `"false"`, or `no`, or when the same skill's fork still runs; otherwise `background`. `wait` uses the delegation; `background` uses RPC `spawn`.

**Lane comparison (R-Q1):**

| Property | Delegation (wait) | RPC spawn (background) |
|---|---|---|
| Where the child runs | Pi's own process, a session with no ambient extension `[UPSTREAM-PROBE]`; confirmed: no hook record and no extension event from the child `[PROBE full]`; it does load the agent's `subagentOnlyExtensions` `[PROBE bind]` | runner process with `PI_SUBAGENT_CHILD=1`, loads the user's extensions `[PROBE full]` (`factory` and `child session_start` logged in the runner pid) |
| Our code in the child | only the child entry, through the per-fork agent's `subagentOnlyExtensions` `[PROBE bind]` | this whole extension, plus any `subagentOnlyExtensions` first |
| Per-launch data | a `globalThis` registry keyed by the per-fork agent name; the delegation refuses `extensionBindings` `[PROBE bind /pfkx]` | top-level `extensionBindings` of `spawn` `[PROBE bind /pbgb]` |
| Plugin hooks in the child | none in this phase; a lane exists through the child entry (follow-up work, see answer C) | own lane: `SubagentStart`, `PreToolUse Bash`, `PostToolUse Bash`, `SubagentStop` with `child: "1"` `[PROBE full]` |
| Tool limits in the child | the child entry runs Phase 5's judge on `tool_call` `[PROBE bind]` (block proved with a probe rule) | this extension in the child reads the bindings |
| Effort in the child | the per-fork definition's `thinking`, or the request's `thinking`, which wins `[PROBE bind /pfkt]` | the per-fork definition's `thinking` `[PROBE bind /pbgb]` (`reasoning: "high"`) |
| Main model turn at the end | none; `pi.sendMessage` with no turn appends `[PROBE full]` | always: `subagent-notify` with `triggerTurn` starts a run `[PROBE full /pbgs, /pbg]` |
| Delay (faux provider) | 184-357 ms overhead | reply 17-101 ms; child starts 3.3-3.5 s later |
| Cancellation | `prompt-template:subagent:cancel` → `cancelled`, `Subagent stopped before completion.` `[PROBE full /pfkc]` | RPC `stop` by run id `[VERIFIED: <SUBAGENTS>/src/extension/rpc.js:445-591]` (not probed) |
| Print mode | runs and returns `[PROBE print]` | no: Pi exits at prompt end, the notice reaches no one `[UPSTREAM-PROBE]` |
| Session switch / reload | pi-subagents drops the attempt with no response (Pitfall 1) | pi-subagents owns delivery and replays undelivered notices `[CITED: <SUBAGENTS>/docs/extension-api.md:664]` |

**R-Q1 answer:** no supported way keeps the notice from waking the model. `triggerTurn` is `result.triggerTurn !== false && scheduledCompletionTriggersTurn(result.scheduleOrigin, details.status)` `[VERIFIED: <SUBAGENTS>/src/runs/background/notify.js:792]`; `result.triggerTurn` and `scheduleOrigin` come from the run's result file and from scheduled runs, not from a `spawn` parameter; `intercomDelivered === true` skips the message only when the user's `intercomBridge.resultDelivery` setting delivers it elsewhere `[VERIFIED: <SUBAGENTS>/src/runs/background/notify.js:766-769]`; `spawnParams` accepts no notice option `[VERIFIED: <SUBAGENTS>/src/extension/rpc.js:379-409]`. In `/pbgw`, the wake started its run while the `input` handler was still awaiting the completion, and the handler's own `sendMessage` joined that run `[PROBE full]`. Recommend the two-lane design and draft SAGAP-08: "RPC `spawn` option that delivers no completion notice (the caller consumes `subagent:async-complete`), so an extension can wait for a child that loads ambient extensions". After the follow-up, SAGAP-08 matters less: the waiting child gets our limits through the child entry; what it still lacks (plugin hooks, plugin MCP tools) has a lane of ours (answer C), so it is follow-up work and not a gap of pi-subagents.

### Pattern 2: The fork plan (domain, pure)

```typescript
// Values the plan reads; every name below is new and [ASSUMED] until the plan fixes it.
export type ForkLane = "wait" | "background";
export interface ForkPlan {
  readonly task: string;              // "Base directory for this skill: <dir>\n\n<filled body>" or the command body
  readonly claudeAgent: string;       // general-purpose | Explore | Plan | <plugin>:<agent>
  readonly agentSource: "general-purpose" | "Explore" | "Plan" | { readonly plugin: string; readonly agent: string };
                                      // the per-fork runtime agent is built from this (Pattern 4, Pattern 10)
  readonly lane: ForkLane;
}
// `context` forks only when the own key holds exactly "fork" (D-RG6-01).
// `background` is false for false, "false", "no" (D-RG6-02); any other value keeps the default.
```

The fallback list of D-RG6-03 needs the installed plugin agents: a name `<plugin>:<agent>` is a plugin agent only when an installed, enabled plugin stages that agent; any other value, `general-purpose`, a bare `pagent`, and no `agent` map to `general-purpose` / `delegate` with one `hookDebugLog` line. pi-subagents itself refuses a bare plugin agent name with `Unknown agent: pagent` plus a directory list `[PROBE full]`, so the mapping must happen before the request, never by retry.

### Pattern 3: The waiting typed fork returns `handled` and posts one custom message

In the `input` handler, after the hooks bridge's `UserPromptSubmit` and `UserPromptExpansion` (registered earlier, so they already ran), the skill-alias or command handler awaits the delegation and returns `{ action: "handled" }`. It then calls `pi.sendMessage({ customType: "claude-fork-result", content, display: true, details }, )` with no `triggerTurn`. With the session idle, Pi appends the message: RPC and JSON clients get `message_start`/`message_end` events for it `[PROBE full, json]`, the next model call carries it as a user-role message `[PROBE full]` (the next call's roles begin `user, system, user`), and extension `message_start` handlers do not fire for it `[PROBE full]` (no `message_start` logged for `probe-fork` in the idle case), so the Phase 5 run record stays closed. Because Pi does not record a handled typed line, `content` holds the typed line and the result, as Claude Code records `<local-command-stdout>` after the typed line `[UPSTREAM-PROBE]`. A `pi.registerMessageRenderer("claude-fork-result", …)` shows it in the TUI.

Proposed content shape `[ASSUMED]`:

```text
/demo:fk alpha beta
<fork result text>
```

### Pattern 4: Runtime agents under namespaced names, registered lazily

- Register through `pi-subagents:runtime-agent-register:v1`; the result is written onto the request synchronously `[CITED: <SUBAGENTS>/docs/extension-api.md:187-224]`, `[PROBE rt]` (`ok: true` for both names).
- Both lanes run the runtime agent: the delegation child and the runner child each got `<active_agent name="pcm-explore"/>` with the extension's prompt and the tools `read, grep, find, ls, bash, contact_supervisor` `[PROBE rt]`. The parent resolves the definition and passes it to the runner, so the docs' "process-local" note does not stop a background launch.
- **A collision breaks pi-subagents for the whole session.** With a user agent file named `Explore`, registration still answered `ok: true`, then every later launch failed, `delegate` included: `Runtime agent 'Explore' collides with configured agent 'Explore' on name or alias 'Explore'.` (delegation `failed`; RPC `execution_failed`) `[PROBE collide]`. The check runs at discovery, not at registration `[VERIFIED: <SUBAGENTS>/src/agents/runtime-agent-registry.js:365-375]`. Names compare case-sensitively and whole (`identityKeys` = name, `localName`, aliases) `[VERIFIED: <SUBAGENTS>/src/agents/runtime-agent-registry.js:249-251]`; builtin names are refused at registration `[VERIFIED: <SUBAGENTS>/src/agents/runtime-agent-registry.js:275-279]`; a name is any string up to 128 characters `[VERIFIED: <SUBAGENTS>/src/agents/runtime-agent-registry.js:9,327]`.
- ~~Recommendation: register `pi-claude-marketplace:Explore` and `pi-claude-marketplace:Plan` once per session.~~ Superseded by the follow-up: **register one runtime agent per fork** under a name that is unique in the process, such as `pi-claude-marketplace:fork-<n>` `[ASSUMED name]`, right before the delegation or the `spawn`, and call `request.result.registration.dispose()` when the fork ends (response, cancel, shutdown, or `subagent:async-complete`; a disposed name then fails with `Unknown agent: pcm-fk-b. Did you mean 'pcm-fk-a'?` `[PROBE bind3]`). The registration result and its `dispose()` are the documented contract `[CITED: <SUBAGENTS>/docs/extension-api.md:189-217]`. Why per fork: the agent name is the only per-launch fact that a waiting child can read (Pattern 9), and the definition's `thinking` carries the skill's effort into both lanes `[PROBE bind]`. Limits: at most 200 runtime agents per Pi process (`MAX_RUNTIME_AGENTS_PER_PI = 200`, error `Runtime agent registry supports at most 200 agents per Pi runtime.`) `[VERIFIED: <SUBAGENTS>/src/agents/runtime-agent-registry.js:8,336-337]`, so dispose in a `finally`. pi-subagents still clears all runtime agents at `session_shutdown` `[VERIFIED: <SUBAGENTS>/src/extension/index.js:1024]`. Never register in a child (`PI_SUBAGENT_CHILD=1`). Draft SAGAP-09 stays: "refuse a runtime agent that collides with a configured agent at registration, or skip it at discovery, instead of failing every launch".
- The definition fields a registration accepts (any other key fails with `Runtime agent definition has unknown fields: …`): `"description", "systemPrompt", "aliases", "tools", "excludeTools", "allowNestedSubagents", "mcpDirectTools", "model", "thinking", "systemPromptMode", "inheritProjectContext", "inheritGlobalContext", "inheritSkills", "defaultContext", "defaultAsync", "defaultTimeoutMs", "defaultToolTimeoutMs", "defaultAcceptance", "acceptanceRole", "runner", "machine", "skills", "skillPath", "extensions", "subagentOnlyExtensions", "mutationTools", "output", "outputMode", "defaultReads", "defaultProgress", "interactive", "maxSubagentDepth", "toolBudget", "permissions"`; `thinking` must be a string or `false` `[VERIFIED: <SUBAGENTS>/src/agents/runtime-agent-registry.js:149-171]`.
- Per-fork definitions: `general-purpose` copies the fields of pi-subagents' `delegate` file (`systemPromptMode: append`, `inheritProjectContext: true`, `tools: read, grep, find, ls, bash, edit, write, contact_supervisor`, `inheritSkills: false`) `[VERIFIED: <SUBAGENTS>/agents/delegate.md:1-8]` with a short prompt of our own; `Explore`/`Plan` are the read-only definitions of D-RG6-03; a plugin agent is Pattern 10. Each sets `thinking` from the skill's effort when it has one. An operator's `agentOverrides.delegate` no longer applies to a general-purpose fork; `subagents.defaultModel`/`defaultThinking` still fill a definition that omits `model`/`thinking` `[CITED: <SUBAGENTS>/docs/extension-api.md:222]`.
- Map the runtime name back to `general-purpose`/`Explore`/`Plan`/`<plugin>:<agent>` for the hook events (Pattern 6, Pattern 7).

### Pattern 5: A background fork's launch travels in `extensionBindings` (R-Q7, amended)

**Use this, not the environment window below.** RPC `spawn` takes `extensionBindings` as a top-level parameter: `spawnParams` passes the flat params to `normalizePublicSubagentExecution` `[VERIFIED: <SUBAGENTS>/src/extension/rpc.js:379-400]`, the param schema declares `extensionBindings` at the top level `[VERIFIED: <SUBAGENTS>/src/extension/schemas.js:138]` (`extensionBindings: Type.Optional(Type.Unsafe({ type: "object", maxProperties: 16, additionalProperties: true, description: "Child-only plain JSON; package.name/1; depth 16, 256 props, 16 KiB." }))`), and the runner host sets `env[PI_SUBAGENT_EXTENSION_BINDINGS_ENV] = encodeExtensionBindings(input.extensionBindings)` in the runner child's own environment `[VERIFIED: <SUBAGENTS>/src/runs/shared/child-launch.js:49-51]`. In run bind, the background child read `{"pi-claude-marketplace/1":{"block":["bash"]}}` in its factory, its `session_start`, and at its `tool_call`, and blocked `bash` `[PROBE bind /pbgb]`. The same object under `options` was silently ignored: the spawn succeeded and the child saw no bindings `[PROBE bind /pbgo]`; only the model's tool flattens `options` (`flattenSubagentToolOptions`) `[VERIFIED: <SUBAGENTS>/src/extension/subagent-options.js:11-27]`, so docs' `options.extensionBindings` names the tool's shape, not RPC's.

Rules the value must meet (`EXTENSION_BINDING_NAMESPACE = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,62})\/[1-9][0-9]{0,8}$/`, at most 16 namespaces, depth 16, 256 properties, `MAX_EXTENSION_BINDINGS_BYTES = 16 * 1024`; plain objects, finite numbers, no cycles) `[VERIFIED: <SUBAGENTS>/src/runs/shared/extension-bindings.js:1-6,54-75]`. Use the namespace `pi-claude-marketplace/1` `[ASSUMED name; matches the pattern]` with `{ runSettings: string[], fork: { claudeAgent, skill } }` `[ASSUMED shape]`. Phase 5 caps its variable at 64 KiB; a fork's rule list must fit in 16 KiB of canonical JSON, else the launch fails before start (pi-subagents throws on normalize) — refuse such a fork with a failure text instead `[ASSUMED handling]`.

Why it is safer than the window: the main `process.env` is never written, so no other launch, no `bash` tool of the main session, and no concurrent fork can inherit a fork's data; no serialization of launches is needed; pi-subagents validates the value and strips any inherited bindings variable from the runner's copy of the parent environment (`omitExtensionBindingsEnv(process.env)`) `[VERIFIED: <SUBAGENTS>/src/runs/background/async-execution.js:542-555]`. What still reaches the child through the environment: Phase 5's `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` while a main record is open, because the runner copies the rest of `process.env`; the child unions it with the bindings' rules (D-RG5-01 "limits add up").

**Superseded — the launch environment window.** Kept for the record:

The runner copies `process.env` inside `spawnRunner` (`runnerEnv = { ...omitGitRoutingEnv(omitExtensionBindingsEnv(process.env)), … }`) `[VERIFIED: <SUBAGENTS>/src/runs/background/async-execution.js:542-555]`, which runs after `emit()` returns and before the reply: a variable deleted right after `emit()` was absent in the child (`mark: null`), one deleted in the reply listener was present (`mark: "mark-rpc-11-…"`) `[PROBE full /pbgs, /pbg]`. So:

1. Serialize background launches (one promise chain per process).
2. Before `emit`, save the current values, then set the launch variables: Phase 5's `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` (the union of the open main record's rules and the fork's `disallowed-tools`, D-RG5-01 "limits add up") and a new `PI_CLAUDE_MARKETPLACE_FORK` holding `{ claudeAgent, skill, effort }` `[ASSUMED name and shape]`.
3. In the reply listener (and on the reply timeout), restore the saved values.

Do not put the fork data into Phase 5's variable: its reader returns `unreadable` for any JSON that is not an array of strings and the child then refuses every tool call (05-06 plan, ruling R19). Any other async launch in the same process inside the window (17-101 ms) inherits the variables; a typed fork runs while the main session is idle, so only a scheduled pi-subagents run could hit it `[ASSUMED risk]`.

### Pattern 6: Inside a runner child

The factory reads the `pi-claude-marketplace/1` namespace of `PI_SUBAGENT_EXTENSION_BINDINGS` (amended; formerly `PI_CLAUDE_MARKETPLACE_FORK`) once when `isSubagentChild(process.env)` (`env[SUBAGENT_CHILD_VARIABLE] === "1"`, `SUBAGENT_CHILD_VARIABLE = "PI_SUBAGENT_CHILD"`) `[VERIFIED: <EXT>/platform/subagent-child.ts:19,29-31]`. It then:

- gives the hooks bridge the Claude agent name, which replaces the `<active_agent>` name (`delegate`, `pcm-explore`) in `SubagentStart`/`SubagentStop`/`StopFailure` and the tool hooks' `agent_type` (the child's identity comes from the `<active_agent name="…"/>` system section today `[VERIFIED: <EXT>/bridges/hooks/runtime.ts:44-46,54]` (`readonly agentType: string;`, `const ACTIVE_AGENT_PREFIX = /^<active_agent name="…"\/>\n\n/`); without the change the probe child reported `agent_type: "delegate"` and `"pcm-explore"` `[PROBE full, rt]`);
- needs no effort code: the per-fork definition's `thinking` reaches the runner child's model calls `[PROBE bind /pbgb]` (`reasoning: "high"`), which resolves A2;
- applies the union of the bindings' `runSettings` and any inherited `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` through Phase 5's judge; an unreadable binding refuses every tool call (R19);
- refuses a start of the same skill inside the child with Claude Code's text `Skill <name> is already executing in this forked context — you are the subagent running it. Execute the instructions in the skill body directly instead of re-invoking the Skill tool.` `[UPSTREAM-PROBE section 4]`;
- runs any other `context: fork` skill inline with one notice (D-RG6-06).

A delegation child runs only the child entry (Pattern 9), which registers no input handler, no skill alias, and no tool, so it can start no fork through this extension and needs none of the rest `[PROBE bind]`. The background definition leaves `subagentOnlyExtensions` out: the full extension already loads there, and the child entry would run first and pre-empt the plugin's `PreToolUse` hooks `[PROBE bind /pbgb]`.

### Pattern 7: Hooks around a delegation (main session, observer)

For this phase the observer stays. The child entry of Pattern 9 could run these two events inside the child with block power (its `agent_before_settle` with `continue: true` made the child run once more, `[PROBE bind]`), but that is follow-up work (answer C). The fork runner knows the start and the end, so it runs `SubagentStart` before the request and `SubagentStop` (or `StopFailure` on `failed`) at the response, with `agent_type` = the Claude name and `last_assistant_message` = the result text, through functions that `index.ts` injects from the hooks bridge (the `recordedMcpServerNames` precedent). Limits, as Phase 4's observer rows: start context, a block, and exit 2 have no effect (SAGAP-01). The response carries `runId` but no child session file (`toSubagentDelegationResponse` projects `finalOutput`, `usage`, digest, not `sessionFile`) `[VERIFIED: <SUBAGENTS>/src/slash/delegation-adapters.js:237-276]`, so `agent_transcript_path` is left out and `agent_id` is the run id: named differences, extending SAGAP-04.

**Main `Stop` after a waiting typed fork:** Pi starts no run, so no `agent_before_settle` fires. Claude Code runs `Stop` with the fork result `[UPSTREAM-PROBE section 3]`. It takes an exported entry of the settle code that runs the `Stop` lane with a given `last_assistant_message`; a block would start one run with the hidden `claude-hook-stop-block` entry, as D-PG5-01 does `[ASSUMED design]`. Recommend it in its own small plan after the tracer, or record it as a named difference if the planner finds the settle code does not split cleanly.

A background fork needs no observer: the child runs its own lane `[PROBE full]`, and the wake run ends with the main `Stop` (`Stop` with `last: "main reply"` after each background end) `[PROBE full]`.

### Pattern 8: Install

- `UNHONORED_FIELDS` today: `"disallowed-tools"`, `"model"`, `"effort"`, `"agent"`, `"context"`, `"background"`, `"hooks"`, `"paths"` `[VERIFIED: <EXT>/domain/invocation-frontmatter.ts:7-24]`; the line is `` `[${sourceName}] dropped fields: ${dropped.join(", ")}` `` `[VERIFIED: <EXT>/domain/invocation-frontmatter.ts:40]`. Phase 5 (05-07) removes `disallowed-tools` and `effort` and turns `droppedInvocationFieldsWarning` into `invocationFieldWarnings`; Phase 6 removes `agent`, `context`, `background`, leaving `model`, `hooks`, `paths`, and adds a line for a `context` value that is not `fork`, `[<source>] unknown context value <value> -- the skill runs inline` `[ASSUMED wording; mirrors 05-07's effort line]`.
- `{requires pi-subagents}`: `needsPiSubagents(agentCount, entries)` returns `agentCount > 0 || hookEntriesNeedPiSubagents(entries ?? [])` `[VERIFIED: <EXT>/domain/components/hooks/pi-subagents-need.ts:50-62]`, called at 11 sites (install, update, reinstall, enable, list, info). A record holds no frontmatter, so add an OPTIONAL record field naming the staged skills and commands with `context: fork` (no generation bump, the `resolvedSha` precedent), and a third argument. A record written before this phase shows no fork marker until `reinstall` or `update`, as for staged hooks (docs/hooks-compatibility.md "The companion marker").
- The plugin installs without `--partial` either way: the skill runs inline without the companion (D-RG6-05).

### Pattern 9: The child entry of a waiting fork (limits in the delegation lane)

**What:** a second, small entry file of this extension that pi-subagents loads only in the child of a waiting fork, because the per-fork runtime agent names it in `subagentOnlyExtensions`. Proved with a probe entry `[PROBE bind]`:

1. The main session builds the launch `{ claudeAgent, skill, rules }` and puts it, frozen, into a `globalThis` registry of its own, keyed by the per-fork agent name: `globalThis[Symbol.for("pi-claude-marketplace.fork-launch.v1")]` `[ASSUMED key]` holding a `Map<string, ForkLaunch>`.
2. It registers the per-fork agent with `subagentOnlyExtensions: [<absolute path of the child entry>]`. The entry finds its own path with `import.meta.url`, which Pi's jiti loader sets for a `.ts` extension (`file:///…/probe-ext.ts`) `[PROBE bind3]`; `fileURLToPath` and `path.join` give the sibling file `[ASSUMED code]`.
3. It sends the delegation; pi-subagents loads the entry in Pi's process for that child only. Another agent's child does not load it `[PROBE bind]` (`pfile0` logged no entry event).
4. In the child, the entry's `before_agent_start` reads the agent name from the leading `<active_agent name="…"/>` section, as `bridges/hooks/runtime.ts` already does (`const ACTIVE_AGENT_PREFIX = /^<active_agent name="((?:[^"&<>]|&(?:amp|quot|lt|gt);)+)"\/>\n\n/;`) `[VERIFIED: <EXT>/bridges/hooks/runtime.ts:54]`, and takes its launch from the registry.
5. Its `tool_call` handler runs Phase 5's judge on the rules and returns `{ block: true, reason }` with Phase 5's refusal text. The model's next call got the reason as the tool result `[PROBE bind]`.
6. At the response, cancel, or `session_shutdown`, the main session deletes the registry entry and disposes the registration.

**Fail closed:** a child of an agent whose name has our fork prefix, with no registry entry or an entry that does not validate, refuses every tool call (Phase 5's R19 rule). A tool call before `before_agent_start` cannot occur (the run starts there), but the handler treats "name not read yet" as "no entry".

**Why a registry and not a module:** the entry imports Phase 5's judge, but its module graph is evaluated again for each child (`moduleCache: false`), so a `.ts` module's state is never the main session's `[PROBE bind2]`, `[VERIFIED: <PI>/core/extensions/loader.js:508-509]`. `globalThis` is the process's and was visible (`mainMark: "main-was-here"`) `[PROBE bind]`.

**Cost:** one more entry file (a fallow `entry` in `.fallowrc.json`, a default export with the accepted `unused-export` marker, a boundary zone that may import the judge; it must NOT be listed in `package.json` `pi.extensions`, or Pi would load it as a main extension); one registration per fork; one evaluation of the entry's import graph per child (a tiny entry: 0.3 s from `started` to the entry's factory, most of it child setup; a larger graph costs more `[ASSUMED]`).

**What it does not do in this phase:** run plugin hooks, start-context, or the stop block in the child, or give the child plugin MCP tools (answer C).

### Pattern 10: A plugin agent's fork (`agent: <plugin>:<agent>`)

A generated agent file is the user's agent for every launch, so the per-launch data cannot live in it. Register a per-fork runtime copy instead, built from the same fields the bridge writes into the generated file (`name`, `description`, `aliases`, `model`, `tools`, `excludeTools`, `allowNestedSubagents`, `thinking`, `skills` + `skillPath`, `systemPromptMode: replace`, `inheritProjectContext: true`, `inheritSkills`, `advertise: true`, `async`, `provenance`) `[VERIFIED: <EXT>/bridges/agents/frontmatter.ts:418-466]` and the body as `systemPrompt`:

| Generated field | Runtime definition |
|---|---|
| body | `systemPrompt`, verbatim |
| `description`, `model`, `tools`, `excludeTools`, `allowNestedSubagents`, `thinking`, `systemPromptMode`, `inheritProjectContext`, `inheritSkills`, `skills` | the same field (`thinking` replaced by the skill's effort when it has one) |
| `skillPath: ../pi-claude-marketplace/resources/skills` (relative to the agents directory) | the absolute path of that directory `[ASSUMED: how a runtime agent resolves a relative `skillPath`]` |
| `async` | `defaultAsync` (or left out: the lane decides) |
| `name`, `aliases`, `advertise`, `provenance` | left out: not accepted fields (`advertise`, `provenance`) or replaced by the per-fork name |
| — | `subagentOnlyExtensions: [<child entry>]` for a waiting fork |

The prompt body and the tool list stay the same; proved with a file agent that differs only by the field (`pfile` vs `pfile0`: both `tools: read, bash, contact_supervisor`, both `You are pfile.`) `[PROBE bind]`. Three things differ: the `<active_agent name="…"/>` line names the per-fork agent, not `demo:pagent`; an operator's `agentOverrides["demo:pagent"]` (model, thinking) does not apply; a plugin agent with `mcp:` tools still cannot run in the foreground (pi-subagents refuses an ambient MCP selection there `[CITED: <SUBAGENTS>/docs/agents.md:580]`). The fork runner should read the fields from the bridge's own render inputs or the generated file `[ASSUMED source]`, never from pi-subagents.

The other way, `subagentOnlyExtensions: <child entry>` in the generated file itself, also loads the entry (the `pfile` agent did) `[PROBE bind]`, but for every launch of that agent, including the model's own `subagent` calls, and it gives a fork no per-launch key. It is the lane for SAGAP-01 (answer F), not for this phase.

### Anti-Patterns to Avoid

- **Awaiting `subagent:async-complete` to make a waiting fork:** pi-subagents wakes the model anyway `[PROBE full /pbgw]`.
- **Using the `pi.idle-wake.v1` reservation to silence a notice:** it is another extension's contract and leaves the notice in the conversation.
- **Registering `Explore`/`Plan` by their bare names:** a user agent of that name breaks every launch `[PROBE collide]`.
- **Deleting the launch variable right after `emit()`:** the runner has not copied it yet `[PROBE full /pbgs]`. Better: do not use the window at all (Pattern 5).
- **`extensionBindings` on the delegation request:** refused with `Unsupported delegation field: extensionBindings.` `[PROBE bind /pfkx]`.
- **`options: { extensionBindings }` on RPC `spawn`:** silently ignored; put it at the top level `[PROBE bind /pbgo]`.
- **Sharing launch data through a module of ours:** a `.ts` module is a new instance in each child `[PROBE bind2]`; use the `globalThis` registry.
- **One runtime agent per agent type for waiting forks:** two forks of the same type at once could not be told apart in the child; register one per fork.
- **Listing the child entry in `pi.extensions`:** Pi would load it in every main session.
- **Importing `pi-subagents/required-child-extensions` or writing its `Symbol.for` registry:** the first breaks the no-import rule (`platform/subagent-child.ts` header), the second is not a supported contract.
- **Deciding "loaded" by the `subagent` tool:** D-RG6-05 says the bus; also wrong inside a fan-out child.
- **Calling `record.expect` or `record.start` for a fork:** the main session gets no setting from a fork (D-RG6-04).
- **Writing the fork result to stdout in print mode:** IL-2 forbids it (see Open Question 1).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| A child that waits | a session or agent loop of our own | pi-subagents structured delegation | Same executor as the `subagent` tool, cancel, usage, timeouts `[CITED: <SUBAGENTS>/docs/extension-api.md:334]` |
| Background completion delivery | own polling of `status.json` plus own wake | pi-subagents' notice | D-RG6-02; pi-subagents replays undelivered notices across shutdown |
| Read-only agents | copying Claude Code prompts | runtime agents with short own prompts | D-RG6-03 |
| Effort words → level | a second table | Phase 5's effort parse and level search | D-RG6-04 says D-RG5-02's words |
| Limit text parsing in the child | a new parser | Phase 5 `child-limits.ts` reader and judge, in both children | Same rules, same refusal text |
| Loading our code into a waiting child | `registerRequiredChildExtensions` (import) or its `Symbol.for` registry | a per-fork runtime agent's `subagentOnlyExtensions` | Event contract only; no import; scoped to one fork |
| Per-launch data for a background child | the main `process.env` window | top-level `extensionBindings` | Validated, capped, scoped to the runner |
| Body filling | a fork-specific filler | `fillSkill` / command fill of the inline path | D-RG6-01: "filled in as for an inline run" |

## Runtime State Inventory

Not a rename or migration phase. The phase adds one optional field to plugin records (Pattern 8); records written earlier load unchanged and show no fork marker until `reinstall` or `update`. No other stored state, service config, OS registration, secret, or build artifact carries a name this phase changes.

## Common Pitfalls

### Pitfall 1: A waiting fork that never ends (lost result)
**What goes wrong:** the `input` handler awaits forever.
**Why it happens:** at `session_shutdown` (reload, new session, switch, quit), pi-subagents calls `promptTemplateBridge.cancelAll()` then `dispose()` `[VERIFIED: <SUBAGENTS>/src/extension/index.js:1059-1062]`; `cancelAll` clears the attempt map, and the executor's later result fails `ownsAttempt`, so no `:response` is ever emitted `[VERIFIED: <SUBAGENTS>/src/slash/prompt-template-bridge.js:317-318,329-330,364-376]: `if (key ? !ownsAttempt(key, controller) : !ownsLegacyRequest(requestId, controller))` returns before `emitTerminal``. With no session context the bridge answers `unavailable_context` instead.
**How to avoid:** the client's wait also ends on this extension's own `session_shutdown`, on the abort signal or Escape, and on a hard ceiling; each path emits the cancel event and resolves as `cancelled`.
**Warning signs:** an RPC `prompt` command that never gets its `response`.

### Pitfall 2: Double wake
**What goes wrong:** a background end starts two runs.
**Why it happens:** the fork code posts its own message with `triggerTurn` besides pi-subagents' notice.
**How to avoid:** for a background fork, post only the launch row, with no turn; leave the end to pi-subagents.

### Pitfall 3: The collision that disables pi-subagents
See Pattern 4. Also the user's own `subagent` tool fails while a colliding runtime agent is registered. Per-fork names with our prefix make a collision with a user's agent unlikely; pi-subagents reports a collision only at the next discovery, so `ok: true` at registration does not prove that the name is free.

### Pitfall 4: The launch variables leak or arrive empty (superseded)
Resolved by the follow-up: a background fork passes its launch in `extensionBindings` and writes nothing to the main `process.env` (Pattern 5). If the planner keeps the window anyway: a restore that uses a value saved before Phase 5's record changed its rules would undo the record's write.

### Pitfall 5: Two forks at once
**What goes wrong:** interleaved launches or a wrong "still runs" answer.
**Why it happens:** RPC clients and the model can start forks while another runs; in the TUI the main loop is blocked in `session.prompt` while an `input` handler waits, so new typed lines queue in `pendingUserInputs` `[VERIFIED: <PI>/modes/interactive/interactive-mode.js:1015-1025,2905-2915]`.
**How to avoid:** a per-process table of running forks keyed by skill name, filled at launch (delegation: request id; background: async id from `subagent:async-started` or the reply) and emptied at the response or at `subagent:async-complete` (payload `id` is the async id) `[PROBE full /pbgw]`; a second start of a skill in the table waits (D-RG6-02). Unique `nodeId` per attempt; pi-subagents answers `duplicate_node` for a reused active `(ownerRunId, nodeId)` `[CITED: <SUBAGENTS>/docs/extension-api.md:377]`.

### Pitfall 6: Reload while a background fork runs
**What goes wrong:** the running-fork table is empty after `/reload`, so a second start does not wait.
**How to avoid:** accept and document it, or ask pi-subagents' `status` RPC for the recorded async ids of this session's forks (kept in a custom entry) `[ASSUMED cost]`. Recommend accepting it in this phase: Claude Code's rule is about a fork that "still runs" in the same session, and a reload is rare.

### Pitfall 7: The foreground child's error text
**What goes wrong:** the user sees pi-subagents' advice. A failed foreground child's `error` holds the model error and then a paragraph: `Agent 'delegate' ran as a foreground child, which never loads the parent's ambient extensions. Provider 'faux' for 'faux/faux-r' was registered by a parent extension; …` `[PROBE full]`.
**How to avoid:** show the first paragraph only `[ASSUMED]`; the hint appears only when the provider came from an extension.

### Pitfall 8: Print mode shows nothing
See Open Question 1.

### Pitfall 9: Old warnings pinned in many places
`dropped fields: … background, context, agent …` appears in `features/skill/frontmatter.feature:57` and the docs `docs/skills-commands-compatibility.md:92,139`, `docs/research/parity-gaps/skills-commands.md:83-84,161`, `docs/competitive-analysis/pi-code-areas.md:90`, `docs/prd/parity-gaps-prd.md:406` `[VERIFIED: git grep 8bbad3b5]`; 05-07 rewrites several of these first, so Phase 6 edits the text 05-07 leaves.

### Pitfall 10: A leaked per-fork registration
**What goes wrong:** after 200 leaked registrations every new runtime agent fails (`Runtime agent registry supports at most 200 agents per Pi runtime.`) `[VERIFIED: <SUBAGENTS>/src/agents/runtime-agent-registry.js:8,336-337]`; the registry entry of the launch also stays.
**How to avoid:** register right before the launch and dispose in a `finally` of every end path (response, cancel, shutdown, async-complete, a refused spawn). A background fork whose completion never arrives in this session is cleared by pi-subagents at `session_shutdown`.

### Pitfall 11: The child entry pre-empts plugin hooks
**What goes wrong:** in a runner child the `subagentOnlyExtensions` load before the settings extensions, so the entry's `tool_call` block runs before this extension's `PreToolUse` dispatch; in `/pbgb` no `PreToolUse` hook ran for the blocked call `[PROBE bind]`.
**How to avoid:** leave `subagentOnlyExtensions` out of a background fork's definition (Pattern 6), and let the entry do nothing when `PI_SUBAGENT_CHILD=1`.

### Pitfall 12: The bindings size cap
**What goes wrong:** a rule list over 16 KiB of canonical JSON makes pi-subagents throw while it normalizes the spawn (`extensionBindings canonical JSON is <n> bytes; maximum is 16384.`) `[VERIFIED: <SUBAGENTS>/src/runs/shared/extension-bindings.js:70-73]`.
**How to avoid:** measure before the spawn and fail the fork with a clear text; Phase 5's 64 KiB cap does not apply here.

### Pitfall 13: An unexpected agent name in the child
**What goes wrong:** the child entry finds a name without our prefix (a later reuse of the entry, or a changed prompt) and blocks or allows by mistake.
**How to avoid:** the entry acts only for names with the fork prefix; for those, a missing or malformed launch refuses every tool call.

## Code Examples

### 1. Ping (loaded or not)

```typescript
// Source: <SUBAGENTS>/docs/extension-api.md:98-110; probe /pping: reply after one microtask.
const requestId = createRequestId();
let reply: unknown;
const off = events.on(`subagents:rpc:v1:reply:${requestId}`, (data) => { reply = data; });
events.emit("subagents:rpc:v1:request", { version: 1, requestId, method: "ping" });
await waitForReplyOrTimeout(() => reply, PING_TIMEOUT_MS); // [ASSUMED helper; ping answered in 7 ms]
off();
```

`ping` answers with no session context, and includes `session` only when one exists `[VERIFIED: <SUBAGENTS>/src/extension/rpc.js:592-595]`; a delegation and a spawn need the context.

### 2. Delegation request

```typescript
// Source: <SUBAGENTS>/src/api/delegation.d.ts:20-36; docs/extension-api.md:334-380.
events.emit("prompt-template:subagent:request", {
  requestId, ownerRunId: sessionId, nodeId: `fork-${requestId}`,
  agent: forkAgentName, task: plan.task, context: "fresh", cwd: ctx.cwd,
  ...(thinking === undefined ? {} : { thinking }),  // "off"|"minimal"|"low"|"medium"|"high"|"xhigh"|"max"
  intercomBridge: { mode: "off" },                   // no supervisor answers a fork child [ASSUMED choice]
  result: { kind: "text" },
});
// Terminal statuses: completed | failed | timed_out | cancelled | interrupted | tool_budget_exhausted |
// structured_output_failed | acceptance_failed | invalid_request | unavailable_context | duplicate_node
```

The child gets `Task: <task>` as its first user message `[PROBE full]` (`last: "Task: [child-task ] Do the fork body."`). Without `intercomBridge`, the child got a `contact_supervisor` tool and an intercom section `[PROBE rt]`; the docs name `{ mode: "off" }` for a delegation that no supervisor will answer `[CITED: <SUBAGENTS>/docs/extension-api.md:419]`.

### 3. RPC spawn

```typescript
// Source: <SUBAGENTS>/src/extension/rpc.js:379-409; probes /pbg and /pbgb.
events.emit("subagents:rpc:v1:request", {
  version: 1, requestId, method: "spawn",
  params: {
    agent: forkAgentName, task: plan.task, async: true, context: "fresh",
    // top level, never under `options` (silently ignored there, /pbgo)
    extensionBindings: { "pi-claude-marketplace/1": { runSettings, fork: { claudeAgent, skill } } }, // [ASSUMED shape]
  },
});
// reply: { version: 1, requestId, success: true, data: { text: "Run fan-out: 1/64 used, …\nAsync: <agent> [<id>]\n\nDetached. …" } }
// error: { success: false, error: { code: "execution_failed", message } }
```

### 3a. A per-fork runtime agent (both lanes)

```typescript
// Source: <SUBAGENTS>/docs/extension-api.md:189-217; probes bind, bind3.
const request = {
  version: 1,
  name: forkAgentName,                          // e.g. "pi-claude-marketplace:fork-7" [ASSUMED]
  definition: {
    ...baseDefinition,                          // delegate copy, Explore, Plan, or plugin agent copy (Pattern 4, 10)
    ...(thinking === undefined ? {} : { thinking }),
    ...(lane === "wait" ? { subagentOnlyExtensions: [childEntryPath] } : {}),
  },
};
events.emit("pi-subagents:runtime-agent-register:v1", request);   // synchronous; result written on the request
// request.result: { ok: true, registration: { dispose(): void } } | { ok: false, error: Error } | undefined (no owner)
try { /* waiting: registry.set(forkAgentName, Object.freeze(launch)); delegate; */ }
finally { /* registry.delete(forkAgentName); */ request.result?.ok && request.result.registration.dispose(); }
// background: dispose at subagent:async-complete for this async id, or at session_shutdown.
```

### 3b. The child entry (waiting lane)

```typescript
// Source: probe <SCRATCH>/06-research/rig/child-ext.ts (run bind). Names [ASSUMED].
export default function forkChild(pi: ExtensionAPI): void {
  if (isSubagentChild(process.env)) return;      // a runner child loads the full extension instead
  let launch: ForkLaunch | "missing" | undefined;
  pi.on("before_agent_start", (event) => {
    const name = activeAgentName(event.systemPrompt);   // the same parse as bridges/hooks/runtime.ts:54
    if (name === undefined || !name.startsWith(FORK_AGENT_PREFIX)) return;
    launch = readForkRegistry(globalThis).get(name) ?? "missing";
  });
  pi.on("tool_call", (event) => {
    if (launch === undefined) return undefined;          // not one of our forks
    const verdict = launch === "missing" ? REFUSE_ALL : judge(launch.rules, event); // Phase 5's judge
    return verdict.blocked ? { block: true, reason: verdict.reason } : undefined;
  });
}
```

### 4. Escape while a typed fork waits

```typescript
// Source: <PI>/core/extensions/types.d.ts:60-63,99-103; <TUI>/tui.js:813-828 (listeners run before the editor).
const offKey = ctx.ui.onTerminalInput((data) => (data === "\u001b" ? (cancel(), { consume: true }) : undefined));
ctx.ui.setStatus("claude-fork", `Running ${name} in a child -- Esc stops it`); // [ASSUMED wording]
try { /* await the delegation */ } finally { offKey(); ctx.ui.setStatus("claude-fork", undefined); }
```

`setWorkingMessage` shows only during streaming, and while an `input` handler waits the session is not streaming (`isIdle` is `!this._isAgentRunActive && !this.isCompacting`) `[VERIFIED: <PI>/core/agent-session.js:1148-1150]`, `[VERIFIED: <PI>/core/extensions/types.d.ts:102-103]`.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Legacy unversioned `prompt-template:subagent:request` | structured delegation with `ownerRunId`/`nodeId` | pi-subagents (before 0.89.2) | the legacy form is refused `[UPSTREAM-PROBE]` |
| `context`, `agent`, `background` dropped with an install warning (D-CF1-05) | honored with pi-subagents; inline with a notice without it | this phase | install text, docs, scenarios change |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Per-fork runtime names `pi-claude-marketplace:fork-<n>` (formerly `:Explore` / `:Plan`) | Pattern 4 | A plugin named `pi-claude-marketplace` with such agents would collide |
| A2 | ~~A thinking level set in the runner child wins over the agent's thinking~~ Resolved: the per-fork definition's `thinking` reaches both lanes `[PROBE bind]` | Pattern 6 | — |
| A3 | Bindings namespace `pi-claude-marketplace/1` with `{ runSettings, fork: { claudeAgent, skill } }` (replaces `PI_CLAUDE_MARKETPLACE_FORK`) | Pattern 5 | Naming only |
| A4 | `intercomBridge: { mode: "off" }` for the delegation | Code example 2 | Child keeps `contact_supervisor`; harmless but differs from Claude Code |
| A5 | Result message content: typed line, then result | Pattern 3 | Wording only |
| A6 | Install line wording for a non-fork `context` value | Pattern 8 | Wording only |
| A7 | A `Stop` lane entry can run outside `agent_before_settle` | Pattern 7 | Main `Stop` after a waiting fork becomes a named difference |
| A8 | ~~Only a scheduled run could launch inside the environment window~~ Moot with `extensionBindings` | Pattern 5 | — |
| A9 | `tool_result` replacement before the hooks bridge's `PostToolUse` order leaves the hook seeing the file text | R-Q2 | `PostToolUse` of `Read` sees the file, not the fork result |
| A10 | Abort signal of `run_plugin_command` cancels a delegation cleanly | R-Q2 | Not probed end to end; the cancel event itself was |
| A11 | `globalThis[Symbol.for("pi-claude-marketplace.fork-launch.v1")]` as the registry key | Pattern 9 | Naming only |
| A12 | The child entry file name (`fork-child.ts`) and its fallow zone | Structure, Pattern 9 | Planner may place it elsewhere; it must stay out of `pi.extensions` |
| A13 | A runtime agent resolves an absolute `skillPath`; the relative one of the generated file needs rewriting | Pattern 10 | A plugin agent's fork would lose its skills; Wave 0 check |
| A14 | The import graph of a real child entry (Phase 5's judge) loads in an acceptable time per child | Pattern 9 | Each waiting fork pays it; measure in Wave 0 |
| A15 | The child entry's `before_agent_start` could add `SubagentStart` context and its `tool_call`/`tool_result` could dispatch plugin tool hooks | answer C | Follow-up only; not this phase |
| A16 | A foreground child gets plugin MCP servers that a `subagentOnlyExtensions` entry registers with `pi.registerMcpServer()` (the docs name only required child extensions) | answer C | Follow-up only |

## Open Questions

1. **Print mode output (D-RG6-02 cannot be met as written).**
   - What we know: in print mode Pi binds no UI context, so `ctx.ui.notify` is `notify: () => { }` `[VERIFIED: <PI>/core/extensions/runner.js:133-137]`, `[VERIFIED: <PI>/modes/print-mode.js:73-75]` (`await session.bindExtensions({ mode: mode === "json" ? "json" : "print", commandContextActions: …` with no UI context); print mode writes only the last assistant message's text `[VERIFIED: <PI>/modes/print-mode.js:117-137]`; `pi.sendMessage` printed nothing `[PROBE print]`. JSON mode prints the custom message as `message_start`/`message_end` `[PROBE json]`.
   - What's unclear: the "sanctioned channel" for print is a no-op in Pi 1.9.1 for every notice of this extension, not only forks.
   - Recommendation: in print mode, send the result through the same notify path as any notice (a no-op today) and through `pi.sendMessage` (kept for `--continue`, when a later run writes the session), and name "a typed fork's result is not printed in `-p`" as a Pi capability gap (no extension API adds an assistant message without a model call). Do not start a model turn for it.

2. **Main `Stop` after a waiting typed fork.** See Pattern 7. Recommendation: implement if the settle code exposes a lane entry without a large refactor; otherwise name it.

3. **"Still runs" across `/reload`.** See Pitfall 6. Recommendation: in-memory only, documented.

4. **Stopping a waiting fork in RPC mode.** While an `input` handler waits, the agent is not streaming, so RPC `abort` does not reach it `[ASSUMED from agent-session.js:1148-1150]`. Recommendation: name it; the client's own session switch ends the wait (Pitfall 1).

5. **Delegation timeout.** Claude Code sets none. pi-subagents applies its own default timeout to children `[UPSTREAM-PROBE]`. Recommendation: pass no `timeoutMs`; map `timed_out` to a failure text.

6. **A waiting fork whose per-fork agent cannot be registered** (no result, `ok: false`, or the 200 cap). What we know: without the registration the child entry cannot load, so the limits cannot hold. Recommendation `[ASSUMED policy]`: fail the fork with a text that names the reason; do not fall back to `delegate` without limits. A fork with no limits at all could fall back to `delegate`, but one rule for both is simpler.

7. **Which name the child sees.** The per-fork agent's `<active_agent>` line names `pi-claude-marketplace:fork-<n>`, not `Explore` or `demo:pagent`. Claude Code's subagent is told its type in its own way `[ASSUMED]`; record it as a named difference unless the maintainer prefers a readable name such as `Explore (fork 3)` (any string up to 128 characters is a valid name).

## Answers to the Brief's Questions (short form)

- **R-Q1:** No. Keep delegation for wait, RPC spawn for background (Pattern 1). Draft SAGAP-08. Amended: the waiting child still gets the skill's limits through the child entry (Pattern 9).
- **R-Q2:** Yes for both. A tool `execute` awaited a delegation (256 ms) and returned `Skill completed (forked execution).\n\nResult:\nchild final text`; a `tool_result` handler awaited one (138 ms) and the model saw `forked read result: child final text` in place of the file `[PROBE full]`. Use Claude Code's texts: `Skill "<name>" completed (forked execution).\n\nResult:\n<text>` and, for a background launch, `Skill "<name>" launched (forked execution, running in the background).` followed by a line naming the async id `[UPSTREAM-PROBE; the second line's form ASSUMED]`. Pass the tool's `signal` as the cancel trigger. The tool path starts no Phase 5 record for a fork.
- **R-Q3:** Pi shows nothing while an `input` handler waits (no loader; the editor accepts text that queues). The extension shows a footer status and consumes Escape through `ctx.ui.onTerminalInput` (Code example 4). RPC has no stop (Open Question 4).
- **R-Q4:** `pi.sendMessage` with no turn appends in TUI, RPC, JSON; prints nothing in print mode; a renderer shows it in the TUI; the content carries the typed line (Pattern 3). In a fresh `-p` session no session file is written when no assistant message follows `[UPSTREAM-PROBE q1]`.
- **R-Q5:** Yes, an RPC child runs its own lane, with pi-subagents' agent name today `[PROBE full]`; the bindings supply the Claude name (amended). A delegation child runs no hook; the fork runner runs the two events in the main session as an observer (Pattern 7). Main `Stop` needs a new entry (Open Question 2).
- **R-Q6:** Works in both lanes; a collision disables every launch; never in a child. Amended: one registration per fork, disposed at its end (Pattern 4).
- **R-Q7:** Inside `spawnRunner`, after `emit()` returns, before the reply. Amended: do not use the environment; pass the launch in top-level `extensionBindings` (Pattern 5).
- **R-Q8:** Texts below.

| Case | pi-subagents gives | Recommended text (Claude Code where probed) |
|---|---|---|
| Child request fails | `status: "failed"`, `error: "<provider error>\n\nAgent 'delegate' ran as a foreground child…"` `[PROBE full]` | the first paragraph, as Claude Code shows `API Error: 400 …` `[UPSTREAM-PROBE]`; `StopFailure` runs, `SubagentStop` does not |
| No text | `status: "failed"`, `Subagent produced no output (possible model cold-start or empty response).` `[PROBE full]` | Claude Code shows `Command completed` and runs `SubagentStop` with `last_assistant_message: ""` `[UPSTREAM-PROBE]`; map this status to that |
| Cancelled | `status: "cancelled"`, `Subagent stopped before completion.` `[PROBE full /pfkc]` | Claude Code records `[Request interrupted by user]`, runs no `SubagentStop`, no `Stop` `[UPSTREAM-PROBE]` |
| Unknown agent | `failed`, `Unknown agent: <name>` + directories `[PROBE full]` | never reached: Pattern 2 maps first |
| Runtime collision | `failed` / RPC `execution_failed` `[PROBE collide]` | fall back to `scout` with a debug line `[ASSUMED]` |
| No session context | `unavailable_context` / RPC `no_active_session` `[UPSTREAM-PROBE]` | run inline with the D-RG6-05 notice `[ASSUMED]` |
| Depth / spawn budget refused | RPC `success: false` with pi-subagents' message (`Nested subagent call blocked (depth=…)`, spawn cap) `[UPSTREAM-PROBE]` | show pi-subagents' message as the failure; no inline retry `[ASSUMED]` |
| Timed out | `timed_out` `[VERIFIED: <SUBAGENTS>/src/api/delegation.d.ts:91]` | pi-subagents' error text |

## Follow-up answers A to F (short form)

- **A. Carriers.** The structured delegation refuses `extensionBindings`: `invalid_request`, `Unsupported delegation field: extensionBindings.` `[PROBE bind /pfkx]`; its fields are `"requestId", "ownerRunId", "nodeId", "agent", "task", "context", "cwd", "model", "thinking", "timeoutMs", "toolBudget", "skill", "artifacts", "intercomBridge", "result"` `[VERIFIED: <SUBAGENTS>/src/slash/delegation-request.js:4-20]`. RPC `spawn` accepts it at the top level only `[PROBE bind /pbgb, /pbgo]`. For one waiting launch, the supported carrier is a runtime agent registered for that fork: its name is the per-launch key, its `subagentOnlyExtensions` loads our child entry, and its `thinking` carries the effort `[PROBE bind]`. Its system prompt is not a carrier: the model reads it.
- **B. The child entry in a waiting fork.** It loads in Pi's process, once per child `[PROBE bind]`. Its `tool_call` handler blocked `bash` with `{ block: true, reason: "probe child ext blocked bash" }`, and the model got that text as the tool result. `before_agent_start`, `tool_result`, `agent_end`, `agent_before_settle`, `agent_settled`, and `session_shutdown` fired; a `continue: true` with a hidden custom message at `agent_before_settle` made the child call the model once more and then end. It sees no `PI_SUBAGENT_CHILD`, no bindings, no `PI_SUBAGENT_PARENT_SESSION`; `ctx.mode` is `"print"`, `hasUI` false; its own session id; a session file under the main session's directory (`<parent session stem>/<runId>/run-0/session.jsonl`); its agent name in the `<active_agent>` line. It shares `globalThis` and `.mjs` modules with the main session, but a `.ts` module is a new instance per child `[PROBE bind2]`. Two children at once kept apart by agent name: A blocked, B ran its `bash` `[PROBE bind /pfk2]`.
- **C. What a waiting fork can get.** Recommend for this phase: the skill's `disallowed-tools` (with an open main record's rules) through Phase 5's judge in the child entry, and the effort through `thinking`. Cost: one entry file, one registration per fork, one `globalThis` registry, one plan (06-07 below). Follow-up work, each with a lane of ours (not a gap of pi-subagents): `PreToolUse`/`PostToolUse` plugin hooks with the child's identity (the entry would import the hooks dispatch; the identity is the per-fork launch's Claude agent name and the child's session id) `[ASSUMED cost, A15]`; `SubagentStart` context (the entry's `before_agent_start`) `[ASSUMED, A15]`; a `SubagentStop` block (the entry's `agent_before_settle` with `continue: true`, proved with a probe message) `[PROBE bind]`; plugin MCP tools: no proved lane (pi-mcp-adapter is ambient and refused in the foreground; Pi's built-in MCP servers through the entry are A16).
- **D. A plugin agent.** Register a per-fork runtime copy of the generated agent (Pattern 10). The prompt body and tools stay the same; the `<active_agent>` name, operator overrides keyed by `<plugin>:<agent>`, and a relative `skillPath` differ. A field in the generated file also loads the entry (`pfile` proved it), but for every launch of that agent and with no per-launch key: that is the SAGAP-01 lane, not this phase's.
- **E. Background.** Yes: top-level `extensionBindings` replaces the environment window of Pattern 5, and is safer: nothing is written to the main `process.env`, no launch is serialized, pi-subagents validates the value and keeps the parent's bindings out of the runner, and the child reads it in its factory, `session_start`, and later `[PROBE bind /pbgb]`. Limits: 16 KiB, top level only.
- **F. SAGAP-01 (the model's own foreground `subagent` calls).** The record at `docs/hooks-compatibility.md:81` (unchanged at HEAD) is right that a foreground child has no `PI_SUBAGENT_CHILD` `[PROBE bind]` and that loading `index.ts` there would run it as a main session. Its conclusion "no signal of its own" does not hold as a reason: (1) a separate child-only entry needs no signal, because pi-subagents loads it only in children `[PROBE bind]`; (2) a foreground child has facts of its own (its session file nests under the main session's directory, its `<active_agent>` line, and bindings when the launcher passes them) `[PROBE bind]`. What does hold: `registerRequiredChildExtensions` is reached only by importing `pi-subagents/required-child-extensions` (`package.json` exports `./required-child-extensions`) `[VERIFIED: <SUBAGENTS>/package.json:98-100]`, `[CITED: <SUBAGENTS>/docs/agents.md:506]`, which the project's no-import rule forbids; the bindings are no signal for the model's own calls, which carry none of ours. For plugin agents, `subagentOnlyExtensions` in the generated file reaches those children without an import `[PROBE bind]` (`pfile`). So the correct reason is a project rule (no import of pi-subagents) plus unbuilt work, not a capability gap of pi-subagents.

## Questionable Decisions

- **D-RG6-02, print mode:** the result cannot reach stdout through a sanctioned channel (Open Question 1).
- **D-RG6-02, "waiting fork starts no model turn":** holds for the delegation lane. Amended: the waiting child now gets its limits through the child entry (Pattern 9); it still runs no plugin hook and has no plugin MCP tool, which is follow-up work with a lane of ours, not SAGAP-01.
- **D-RG6-03, Explore/Plan as runtime agents:** fine in both lanes, but only under namespaced names; the hook events still say `Explore`/`Plan` through the mapping. Amended: every fork, `general-purpose` and `<plugin>:<agent>` included, runs a per-fork runtime agent, so "`general-purpose` is pi-subagents' `delegate`" becomes "a copy of `delegate`'s fields with a prompt of ours", and "an installed plugin agent" becomes "a per-fork copy of it"; operator overrides keyed by those names no longer apply, and the child's `<active_agent>` line names the copy.
- **D-RG6-03, "one debug line" for the fallback:** pi-subagents' own `delegate` differs from Claude Code's general-purpose agent (tools, prompt); this is already a named difference in the decision.
- **D-RG6-04, effort in a background fork:** resolved: the per-fork definition's `thinking` reaches both lanes. "`disallowed-tools` hold in the child where this extension runs in it" now covers both lanes (the child entry in the waiting child).
- **D-RG6-05, "loaded":** `ping` stays the test. The per-fork registration gives a second answer at launch: no `request.result` means no owner listens `[CITED: <SUBAGENTS>/docs/extension-api.md:224]`; treat that like "not loaded" (inline + notice).
- **D-RG6-06, refusal text "when the code can tell":** only in a runner child; a delegation child runs only the child entry, which starts nothing. The depth marker stays `PI_SUBAGENT_CHILD` for a runner child; a waiting child needs none, because the child entry loads only there and registers no start point.
- **D-RG6-07, marker for old records:** needs a new optional record field; records from before the phase show no marker until reinstall or update.
- **Roadmap note "adds the delegation client to `platform/subagent-bus.ts`":** followed; the file grows from 63 lines to a few hundred.

## Recommended Plan Split

Each plan smaller than Phase 5's; tracer first. Amended after the follow-up: every fork runs a per-fork runtime agent (06-01 brings the registration), the background lane passes `extensionBindings` (06-04 loses the environment window), and a new plan 06-07 brings limits into the waiting child.

| Plan | Wave | Content | Scenarios |
|---|---|---|---|
| 06-01 tracer | 1 | `domain/fork-plan.ts` (context, background, task text, general-purpose mapping); client `ping` + `delegate` + register/dispose a runtime agent in `subagent-bus.ts`; a per-fork general-purpose agent (the `delegate` field copy, own short prompt), disposed in a `finally`; skill-alias input branch for `wait`; `sendMessage` + renderer; inline + notice without pi-subagents; ends the wait on `session_shutdown` | fast profile, pi-subagents companion: a typed `background: false` fork shows the result, the child's first user text is `Task: Base directory for this skill: …`, the main model gets no call; without the companion: inline + notice |
| 06-02 agents | 2 | `domain/fork-agent.ts`: Explore, Plan, and the plugin agent copy (Pattern 10, incl. the absolute `skillPath`); effort → definition `thinking`; `intercomBridge` off; observer `SubagentStart`/`SubagentStop`/`StopFailure` for a delegation (injected) | fast: `agent: Explore` child gets the read-only tools; `pagent` → general-purpose with the hook `agent_type`; `agent: demo:pagent` child gets the plugin agent's prompt and tools |
| 06-03 model start points + commands | 2 | `run_plugin_command` execute (wait and background launch text); `SKILL.md` read `tool_result`; typed command branch; print/json forced wait; second start waits; Escape + status | fast: tool result texts; a typed command fork has no base-directory line |
| 06-04 background lane | 3 | `spawn` with top-level `extensionBindings` (16 KiB check), `subagent:async-started`/`async-complete`, dispose at completion, launch row, running-fork table; child side reads the bindings (Claude name, limits union with an inherited `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, same-skill refusal, inline + notice in a child) | real-child fixture (slow): one background fork whose `SubagentStart`/`SubagentStop` name `general-purpose` and whose child refuses a `disallowed-tools` call; fast: "pi runs … as a pi-subagents background child" runs a fork inline with the notice |
| 06-05 install + docs | 2 | dropped list; non-fork `context` line; optional record field + `needsPiSubagents` third input; docs (`docs/research/claude-forked-skills.md` copy, `skills-commands-compatibility.md` naming the waiting child's missing plugin hooks and MCP tools as follow-up work, `hooks-compatibility.md` SAGAP-01 reason per answer F and the SAGAP-04 text, BACKLOG SAGAP-08/09, PROJECT rows) | `features/skill/frontmatter.feature`, `features/slash-command/frontmatter.feature`, a marker scenario on install/list |
| 06-06 main Stop (optional) | 3 | the `Stop` lane entry and the block turn (Open Question 2) | fast: main `Stop` gets the fork result |
| 06-07 limits in the waiting child | 3 (after 06-02) | the child entry (Pattern 9): `globalThis` registry, `before_agent_start` name read, Phase 5 judge on `tool_call`, fail closed, nothing under `PI_SUBAGENT_CHILD=1`; the waiting lane adds `subagentOnlyExtensions`; `.fallowrc.json` entry and zone; registry set and cleared by the fork runner | fast: a typed `background: false` fork with `disallowed-tools: Bash` whose child's `Bash` call is refused with Phase 5's text while the main model gets no call; two waiting forks at once, one limited (model start points) |

Follow-up work, not this phase (each has a lane of ours; name it in the docs, not as a pi-subagents gap): plugin `PreToolUse`/`PostToolUse` hooks with the child's identity in a waiting child; `SubagentStart` context and a `SubagentStop` block inside the waiting child; plugin MCP tools in a waiting child; SAGAP-01 for plugin agents through `subagentOnlyExtensions` in the generated file. Phases 7-13 get no code here; Phase 13 reuses the client's `delegate`/`spawn`, the per-fork registration, and the depth reading.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | v26.15.0 | — |
| Pi | runtime | ✓ | 1.9.1 | — |
| pi-subagents (optional peer cache) | both lanes, scenarios | ✓ | 0.89.2 | `node scripts/install-test-peers.mjs` |
| `unshare` | sandboxed probes only | ✓ | util-linux | — |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), cucumber-js (behavior) |
| Config file | `cucumber.json` profiles `adapter`, `builtin` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| Full suite command | `npm run check` |

One scenario: `npx cucumber-js --profile <profile> --name '<scenario title>'`; chosen paths: `npm run test:cucumber:profile -- --profile <adapter|builtin> <paths>`; one pair's coverage: `npm run test:coverage:direct -- <path>` `[CITED: .agents/skills/local-verification/rules/commands.md]`.

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FMRUN-04 | plan: context/background/agent mapping, task text | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/fork-plan.test.ts` | ❌ Wave 0 |
| FMRUN-04 | client: ping, delegate (all statuses, shutdown, cancel), spawn reply, validation | unit | `… --test test/platform/subagent-bus.test.ts` | ✅ (extend) |
| FMRUN-04 | runner: lane choice, running table, environment window, texts | unit | `… --test test/orchestrators/fork/run-fork.test.ts` | ❌ Wave 0 |
| FMRUN-04 | typed waiting fork, inline without companion, agent mapping, tool texts | cucumber (fast profile) | `npm run test:cucumber:profile -- --profile builtin features/skill/fork.feature` | ❌ Wave 0 |
| FMRUN-04 | background fork with hooks and limits | cucumber (real child, slow) | `… features/plugin/subagent-child.feature` | ✅ (extend) |
| FMRUN-04 | per-fork agent definitions (delegate copy, Explore, Plan, plugin agent copy, `thinking`, `subagentOnlyExtensions` only for wait) | unit | `… --test test/domain/fork-agent.test.ts` | ❌ Wave 0 |
| FMRUN-04 | child entry: name read, registry lookup, judge verdicts, fail closed, inert under `PI_SUBAGENT_CHILD=1` | unit | `… --test test/fork-child.test.ts` `[ASSUMED path]` | ❌ Wave 0 |
| FMRUN-04 | waiting fork with `disallowed-tools` refuses the child's call; two forks at once | cucumber (fast profile) | `… features/skill/fork.feature` | ❌ Wave 0 |
| HTYP-08 | fork inside a child runs inline with notice; same-skill refusal | unit + cucumber (background-child stand-in) | `… features/skill/fork.feature` | ❌ Wave 0 |
| FMRUN-08 (part) | dropped list, non-fork context line, marker | unit + cucumber | `… features/skill/frontmatter.feature` | ✅ (change) |

### Sampling Rate

- **Per task commit:** the owner test of each changed source, and `npm run check:commit` through the hook.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `test/domain/fork-plan.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, `test/orchestrators/fork/fork-launch.test.ts`
- [ ] A fake of the pi-subagents bus (`test/platform/subagent-bus-fake.ts`) that answers ping, delegation, spawn, and completion, for the orchestrator and edge tests
- [ ] Harness: the fast profile's scripted model serves a delegation child (same process, same provider) `[PROBE full]`; a background child needs the real-child fixture, because the profile Pi passes the scripted model with `-e` and a runner loads only the user's settings extensions `[VERIFIED: features/support/world.ts:1621-1623 @8bbad3b5]` (`PiProcess.start(piSandbox, …, { extensions: [ SCRIPTED_MODEL_EXTENSION, …`). The real-child fixture must gain a skills table.
- [ ] Waiting without sleep: wait for the RPC record `message_start` whose `customType` is `subagent-notify`, then `agent_settled` `[PROBE full]` (rpc.jsonl lines 124-125), instead of a quiet period.
- [x] ~~A2 check~~: resolved by run bind (the per-fork definition's `thinking`).
- [ ] A13 check: a per-fork copy of a plugin agent with `skills` resolves them with an absolute `skillPath`.
- [ ] A14 check: time from `prompt-template:subagent:started` to the child entry's factory with the real judge imported.
- [ ] The fast-profile scenario of 06-07 needs the child entry at an absolute path inside the sandboxed install; the delegation child uses the scripted model the main session registered `[PROBE full]`.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | yes | `disallowed-tools` in both children through Phase 5's judge (runner: bindings; waiting: the child entry); fail closed on an unreadable launch (R19) |
| V5 Input Validation | yes | typebox validation of every bus reply, of the bindings, and of a registry entry; the bindings' 16 KiB cap |
| V6 Cryptography | no | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Another extension spoofs a delegation response or completion | Spoofing | match `requestId`, `ownerRunId`, `nodeId` exactly; match the async id; validate shape |
| A forged or oversized binding in a runner child | Tampering | pi-subagents validates plain JSON and caps it at 16 KiB; we parse in try/catch with a typebox check; unreadable → refuse tool calls (limits) and use `general-purpose` (name) |
| Another extension in Pi's process reads or changes the `globalThis` fork registry | Tampering / Information disclosure | same trust boundary as `process.env` (any extension in the process can already reach both); entries frozen, keyed by the per-fork name, removed at the fork's end; the child entry fails closed on a missing or malformed entry |
| Limits escape through a waiting fork | Elevation of privilege | the child entry runs Phase 5's judge on every `tool_call` (Pattern 9); fail closed (R19); a fork whose agent could not be registered with the entry does not start (failure text), never runs without its limits `[ASSUMED policy]` |
| The child entry loads where it should not (main session, another agent) | Elevation of privilege / Tampering | never listed in `pi.extensions`; named only in the per-fork definition; it acts only for names with the fork prefix and does nothing under `PI_SUBAGENT_CHILD=1` |
| A colliding runtime agent disables pi-subagents | Denial of service | namespaced per-fork names (Pattern 4) |
| Leaked registrations exhaust the 200-agent registry | Denial of service | dispose in `finally` on every end path (Pitfall 10) |
| A child's result text holds terminal escapes or prompt text | Tampering | shown through the renderer as plain text; it reaches the model as user-role content, as Claude Code's local-command stdout does |

## Sources

### Primary (HIGH confidence)
- Sandboxed probe runs full, rt, collide, print, json, bind, bind2, bind3 (this session)
- `<SUBAGENTS>` 0.89.2: `src/api/delegation.d.ts`, `src/slash/prompt-template-bridge.js`, `src/slash/delegation-adapters.js`, `src/extension/rpc.js`, `src/extension/index.js`, `src/runs/background/notify.js`, `src/runs/background/async-execution.js`, `src/shared/parent-wake.js`, `src/agents/runtime-agent-registry.js`, `src/slash/delegation-request.js`, `src/runs/shared/extension-bindings.js`, `src/runs/shared/child-launch.js`, `src/extension/schemas.js`, `src/extension/subagent-options.js`, `agents/delegate.md`, `package.json`, `docs/extension-api.md`, `docs/agents.md`, `docs/tool-reference.md`
- `<PI>` 1.9.1: `core/extensions/loader.js`, `core/agent-session.js`, `core/extensions/runner.js`, `core/extensions/types.d.ts`, `modes/print-mode.js`, `modes/interactive/interactive-mode.js`; `<TUI>/tui.js`
- `<EXT>` at 8bbad3b5: `platform/subagent-child.ts`, `platform/subagent-bus.ts`, `domain/invocation-frontmatter.ts`, `domain/components/hooks/pi-subagents-need.ts`, `bridges/hooks/runtime.ts`, `bridges/agents/frontmatter.ts`, `persistence/state-io.ts`
- `06-UPSTREAM-PROBE.md`, `05-CONTEXT.md`, 05-06 and 05-07 plans

### Secondary (MEDIUM confidence)
- `docs/hooks-compatibility.md` "Subagent hooks" at 8bbad3b5 (SAGAP-01 to SAGAP-07)

### Tertiary (LOW confidence)
- None beyond the Assumptions Log.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - no new package; versions read from the installed copies
- Architecture: HIGH for the lanes, the child entry, the per-fork agent, and `extensionBindings` (probed); MEDIUM for module placement and the plugin agent copy (A13)
- Pitfalls: HIGH for 1, 3, 4, 5 (source and probe); MEDIUM for 6, 7

**Research date:** 2026-12-16
**Valid until:** the next pi-subagents release above 0.89.2 (the delegation and notice code changes often), or 30 days
