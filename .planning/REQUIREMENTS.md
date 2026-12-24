# Requirements: pi-claude-marketplace, milestone runtime-gaps (Claude Code Run-time Parity Gaps)

**Defined:** 2026-12-14
**Core Value:** A Pi user can run `/claude:plugin install <plugin>@<marketplace>` and, after `/reload`, have every supported Claude plugin component appear as a working Pi-native artifact -- atomically, recoverably, and with soft-dependency degradation that never blocks the install.

**Milestone goal:** run the Claude Code run-time capabilities that an installed plugin can use and this extension does not run yet, as the pi-code comparison of 2026-12-13 listed them. A capability that stays open at the end gets a recorded decision or a named Pi or companion gap.

**The parity rule (D-RG-01):** parity with Claude Code means parity with what Claude Code can do, not only with what the official plugin marketplace uses. Use in a plugin sample can order the work. It is not a reason to leave a capability out.

**Evidence:** `.planning/research/` (STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md, SUMMARY.md, 2026-12-14), checked against Claude Code 2.1.346, Pi 1.9.1 and 1.10.0, pi-subagents 0.89.2 and 0.90.0, and pi-mcp-adapter 7.0.1. The scope comes from `docs/competitive-analysis/pi-code.md` (candidates PC-01 to PC-23), `docs/prd/parity-gaps-prd.md` sections 6.3, 6.4, and 8, and the BACKLOG items SAEVT-01, HKMS-01, HOOKMERGE-01, HOOKENV-01, AGTMEM-01, and SKILLMODEL-01. The Claude Code 2.1.346 binary holds its code as bytecode, so only its strings can be read. Where a contract point rests on a string fragment or on nothing, the owning phase checks it with `.agents/skills/claude-code-compat-research` before a scenario pins it.

**How a requirement closes:** each requirement ends in one of three states, and the milestone summary names the state of each one.

1. Shipped, with a cucumber scenario that fails without the change.
2. Closed by a recorded decision with an ID in `.planning/PROJECT.md`.
3. Closed as a named Pi or companion gap: the exact missing API and the report the user sees for it. A companion gap (pi-subagents, pi-mcp-adapter) also gets a drafted upstream request under `.planning/upstream/`. A Pi gap gets none: the project works within Pi's feature set and proposes no change to Pi itself (D-RG-02).

A project rule (NFR-5, a rule-pack chokepoint, the choice of runner) is never a state 3 reason. It is a question for the maintainer.

**Marks:**

- **[decision]** -- the maintainer decides in the discuss step of the owning phase whether and how the capability ships, and the decision is recorded with an ID before the plan. If the decision declines it, the requirement closes in state 2, and the plugin still reports the capability as unsupported.
- **[research]** -- the phase first establishes the upstream contract and the Pi or companion seam. The requirement then closes in the state that the evidence gives.
- **per discuss** -- the requirement depends on a question that the owning phase answers in discuss and records as a decision.

## v1 Requirements

### Hook sources (HSRC)

- [x] **HSRC-01**: A plugin whose `plugin.json` declares `hooks` as a path, an inline object, or an array of either installs with those hooks. They run together with the hooks of `hooks/hooks.json`: the default file first, then what the manifest declares, in order, for each event. The plugin is no longer `partially-available` with `{unsupported hooks}` for this field (amends D-CF5-20).
- [x] **HSRC-02**: A manifest path that names `hooks/hooks.json` loads that file once (D-CF5-27 holds). A hooks file that a path names and that lacks the `hooks` wrapper fails as in Claude Code. A path that leaves the plugin root is refused (NFR-10).
- [x] **HSRC-03**: With a `plugin.json` present, inline `hooks` in the marketplace entry replace, for each event the entry declares, the matchers of every other source, `hooks/hooks.json` included. Events that only the manifest or `hooks/hooks.json` declares keep theirs.
- [x] **HSRC-04**: With no `plugin.json`, the marketplace entry is the manifest: its inline `hooks` are the plugin's hooks, and the hooks of `hooks/hooks.json` do not load. A path or array form in an entry, and an entry with `strict: false` that declares components beside a `plugin.json`, are reported with Claude Code's reason and run no hooks from the refused source.
- [x] **HSRC-05**: Install, update, reinstall, enable, and `info` read one composed hooks value, so they agree on which hooks a plugin has. `info` shows the hooks of every source.
- [ ] **HSRC-06**: A plugin that an earlier release installed without its declared hooks gets them through a documented command. Which command (an update, a reinstall, or `reset` after a generation change under GEN-01) is per discuss.

### Hook matchers (HMAT)

- [x] **HMAT-01**: While pi-subagents is loaded, a `PreToolUse`, `PostToolUse`, or `PostToolUseFailure` hook whose matcher names `Agent` runs when the model calls the pi-subagents tool. Its stdin carries `tool_name: "Agent"`, and `tool_input` and `tool_response` in Claude Code's form, with the documented fields that pi-subagents can supply (`prompt`, `subagent_type`, and the response fields; `description` has no source there, D-RG4-03).
- [x] **HMAT-02**: A hook whose matcher names `Task` behaves as Claude Code 2.1.347 does for that matcher. The phase first establishes that behavior, which no document states. **[research]**
- [x] **HMAT-03**: Which calls of the pi-subagents tool count as an `Agent` call (a single run, a chain, a parallel run, a management call) follows a recorded rule, and `docs/hooks-compatibility.md` states it. A `PreToolUse` block stops the call in every form that counts.

### Hook events (HEVT)

- [x] **HEVT-01**: A `PostModelSwitch` hook runs after the session model changes, on Pi's `model_select` event, for each source that Pi reports. A source that Claude Code has and Pi never reports (a restore on resume, if the phase finds no emitter) closes as a named Pi gap. Its stdin carries `from_model`, `to_model`, `requested_model`, and `source`, and the fields that Pi cannot supply are omitted by a recorded rule. A plugin that declares the event is no longer partial for it.
- [x] **HEVT-02**: The matcher of a `PostModelSwitch` hook follows a recorded rule from a Pi model id to the name that Claude Code matches. A matcher that this rule can never satisfy is reported at install and never fails to run in silence. The rule is per discuss (HKMS-01).
- [x] **HEVT-03**: Text that a `PostModelSwitch` hook returns (`additionalContext` or plain output) reaches the model with the next request, and after several switches only the last target's text is sent, as in Claude Code 2.1.346.
- [x] **HEVT-04**: `PreModelSwitch` closes as a named Pi gap: Pi has no event before a model change that a handler can cancel. The plugin reports the event as unsupported. No request to Pi is drafted (D-RG-02).
- [x] **HEVT-05**: A `SubagentStart` hook runs when a pi-subagents child starts, in each run kind that gives a signal. Its stdin carries `agent_id` and `agent_type`, and its `additionalContext` reaches the child before the child's first prompt where the run kind allows it.
- [x] **HEVT-06**: A `SubagentStop` hook runs when a pi-subagents child finishes. Its stdin carries `agent_id`, `agent_type`, `stop_hook_active`, and, where a source exists, `last_assistant_message` and `agent_transcript_path`. A block keeps the child running in each run kind that allows it.
- [x] **HEVT-07**: Each subagent run fires each of the two events exactly once, whether the parent session or the child dispatches it. A run kind with no signal, or with no way to block, closes as a named pi-subagents gap with a drafted request, and `docs/hooks-compatibility.md` lists it.
- [x] **HEVT-08**: The matcher and `agent_type` of the two subagent events use Claude Code's name for a plugin agent (`<plugin>:<agent>`), not the generated Pi agent name.
- [x] **HEVT-09**: A `Notification` hook whose matcher admits `idle_prompt` runs once after the run has ended and the session has stayed idle for Claude Code's delay. Input, a new run, a session switch, and a running background child cancel it. Every other notification type stays reported as unsupported. **[decision]**
- [x] **HEVT-10**: Whether Claude Code runs `PreToolUse` and `PostToolUse` hooks for a shell line that the user types with `!` is established by a probe. If it does, the hooks run on Pi's `user_bash` event. If it does not, the row closes with that evidence recorded. Claude Code 2.1.348 runs no hook for such a line, so the extension runs none, and D-RG16-01 closes this line in state 2, with the evidence in `docs/research/claude-typed-shell-lines.md`. **[research]**

### Hook variables (HVAR)

- [x] **HVAR-01**: Every hook command sees `CLAUDE_CODE_CHILD_SESSION=1` and `CLAUDE_PID` (the process id of the Pi process that runs the hook) in its environment, in the synchronous and the async-rewake lanes alike. Neither variable is put on `process.env`.
- [x] **HVAR-02**: Every hook command sees `CLAUDE_EFFORT` when the session has an effort level that Claude Code names. Its value equals the `effort.level` field of the same hook's stdin.
- [x] **HVAR-03**: `CLAUDE_CODE_SESSION_ATTENDED` stays unset, by a recorded decision: Claude Code 2.1.346 documents no contract for it. `docs/env-vars.md` lists each of the four variables with its delivery or its reason.

### Hook handler types (HTYP)

- [x] **HTYP-01**: Hook handler types are admitted by one closed table of (event, type) pairs that follows Claude Code 2.1.346. A hook whose type its event does not take, or whose type this extension does not run, is reported at install and in `info`. It never runs and never disappears in silence.
- [x] **HTYP-02**: Every handler type returns its result through the decision model that `command` hooks use, so a block, added context, an input change, and a failure act the same for each type. Each type has Claude Code's default timeout, and a hook that hangs ends at its timeout and does not hold the turn.
- [x] **HTYP-03**: An `http` hook sends its input as a JSON `POST` to its `url` and reads the response as Claude Code does (an empty 2xx, a JSON 2xx, any other body, a non-2xx status, a failed connection, a timeout, and `onFailure`). Header values take only the variables in `allowedEnvVars`. **[decision]**
- [x] **HTYP-04**: D-RG11-01 records the NFR-5 permission for an `http` hook. Only `platform/http-hook-request.ts` gains a `no-network-modules` exemption for HTTP, HTTPS and DNS. The URL allowlist has a recorded home, a recorded default when it is absent, and a recorded rule for redirects, for private and loopback addresses, and for a run with no user present. A refused request names the reason. **[decision]**
- [x] **HTYP-05**: A `prompt` hook sends its prompt, with the hook input in place of `$ARGUMENTS`, to a model, and reads the answer `{ok, reason, impossible}`. `ok: false` acts for each event as in Claude Code, `continueOnBlock` included. The model for the call, in a main session and in a pi-subagents child, follows a recorded rule, and the call has its place in the network policy. **[decision]**
- [x] **HTYP-06**: An `agent` hook runs its prompt as a pi-subagents child with a limited tool set and reads the same answer. What pi-subagents cannot give (the turn limit, for example) closes as a named gap with a drafted request. Without pi-subagents, the plugin's row says `{requires pi-subagents}`, the plugin installs without `--partial`, and the hook is skipped (D-RG13-04). **[decision]**
- [x] **HTYP-07**: An `mcp_tool` hook calls the named tool of the named plugin server on each route that lets an extension call an MCP tool, and reads the answer as Claude Code does. A route with no such call (Pi's built-in MCP at 1.9.1) closes as a named Pi gap with no request to Pi (D-RG-02), and the plugin reports the hook as unsupported under that implementation. **[research]**
- [x] **HTYP-08**: A child session that a hook or a skill starts cannot start further children without limit. The child carries a marker, and a recorded depth limit stops the chain with a notice.

### Skill and command frontmatter at run time (FMRUN)

- [x] **FMRUN-01**: A typed skill or command whose frontmatter sets `effort` runs at that effort level, and the session returns to its own level when the run ends. The same holds when the model starts the command through the `run_plugin_command` tool.
- [x] **FMRUN-02**: While a skill or command whose frontmatter sets `disallowed-tools` runs, the model cannot call the named tools, under either MCP implementation. The tools are available again when the run ends.
- [x] **FMRUN-03**: A per-run setting is restored on every way a run can end (done, aborted, failed, or a session switch; a compaction continues the run). Nested skills follow Claude Code: the last effort wins, the tool limits add up, and all of it ends with the run (D-RG5-01). A session that a user resumes after a crash does not keep a skill's setting.
- [x] **FMRUN-04**: With pi-subagents loaded, a skill with `context: fork` runs its body as the task of a child of the type that `agent` names. The child runs in the background by default, and `background: false` waits for its result in the same run. The built-in type names (`Explore`, `Plan`, `general-purpose`) follow a recorded mapping, per discuss. Without pi-subagents, the body runs in the main session and a notice says so.
- [x] **FMRUN-05**: A skill or command that the user types and whose frontmatter sets `model` runs on that model, by a recorded rule from Claude Code's model names to Pi models, and the session returns to its own model when the run ends. A skill that the model starts keeps the session model, as in Claude Code. Whether the extension's own switch fires `PostModelSwitch` is per discuss. **[decision]**
- [x] **FMRUN-06**: The `hooks` of a skill's frontmatter become active when the skill is invoked on a path the extension owns (typed, or the model's read of the staged `SKILL.md`; D-RG10-01) and stay active until the session ends or is replaced. `once: true` removes a hook after its first successful run. Claude Code's limits apply. **[decision]**
- [x] **FMRUN-07**: A typed call of a skill or command with `user-invocable: false` is refused with Claude Code's message, and the model can still run it (reopens D-CF3-02 and D-CF1-09). **[decision]**
- [ ] **FMRUN-08**: Install no longer warns that a field is dropped when this milestone makes the extension honor it, and still warns for each field it does not honor (amends D-CF1-05). What cannot apply when the model reads a skill file itself (Pi gives an extension no event there) closes as a named Pi gap that extends SKILLMODEL-01.

### Agent fields (AGFD)

- [x] **AGFD-01**: An agent's `memory: user` or `memory: project` maps onto the memory field of pi-subagents, with a path for each agent, if the phase confirms the field at the floor version. `memory: local` closes as a named gap or a recorded decision (AGTMEM-01). **[research]**
- [x] **AGFD-02**: An agent's `maxTurns` and `isolation` each close as shipped, as a recorded decision, or as a named pi-subagents gap with a drafted request. Install reports each field it drops, as today. **[research]**

### Records and open rows (GAPS)

- [ ] **GAPS-01**: Every requirement above ends in one of the three closing states, and the milestone summary lists each requirement that did not ship, with its decision ID or its named gap. The milestone audit fails on a requirement with no state.
- [ ] **GAPS-02**: Each drafted upstream request is a file under `.planning/upstream/` that names the companion (pi-subagents or pi-mcp-adapter), the missing API, and the capability it unblocks. No file there names Pi itself (D-RG-02).
- [ ] **GAPS-03**: The compatibility documents describe what ships: `docs/hooks-compatibility.md` (events, handler types, matchers, sources), `docs/env-vars.md`, `docs/research/claude-hooks-vs-pi-events.md` (the `model_select` and pi-subagents statements that SAEVT-01 and HKMS-01 name), the skill and command frontmatter tables, the READMEs, and `docs/output-catalog.md` for each new or removed message.
- [ ] **GAPS-04**: The BACKLOG entries that this milestone closes or changes say so (SAEVT-01, HKMS-01, HOOKMERGE-01, HOOKENV-01, AGTMEM-01, SKILLMODEL-01), and the two Claude Code events found outside the scope (`Interrupt` and `PreSkillShellCommand`) each have an entry.
- [ ] **GAPS-05**: A companion floor that a capability raises is raised in every place that names it (`package.json`, the lock, `test/integration/optional-peer-suite-versions.json`, the documents, AGENTS.md), by an amendment of D-CPR-01 or D-CPR-02.

## v2 Requirements

Deferred. Tracked in `.planning/BACKLOG.md`, not in this roadmap.

- **OUTSTYLE-01**: plugin output styles.
- **CCTOOLS-01**: Pi tools for the Claude Code tools that Pi lacks (a skill tool, `TodoWrite`, `WebFetch`, `WebSearch`, `AskUserQuestion`, `NotebookEdit`), and the hook matchers and agent grants that depend on one.
- **USRCFG-01**: saved plugin option values, and with it the `import` of the values a user saved in Claude Code (PC-16).

## Out of Scope

| Feature | Reason |
| --- | --- |
| Output styles (PC-19) | Left out by the maintainer on 2026-12-14. Filed as OUTSTYLE-01 |
| Any new tool of our own, and the matchers `Skill`, `WebFetch`, `TodoWrite` that need one (PC-23) | Left out by the maintainer on 2026-12-14, who may take it up later. Filed as CCTOOLS-01 |
| An MCP client of our own (`ws`, `sse`, `headersHelper`) | A second runtime beside the two that the extension supports |
| A subagent runner of our own | RTREG-01 and the pi-subagents integration stand |
| Managed-settings control of plugins (PC-18) | Managed settings are Claude Code files. Not in this milestone |
| Reading Claude Code's files or installed plugins in place (PC-17 included) | Decided 2026-08-13 and 2026-12-13 |
| The agent model rule at run time (PC-14) | A Pi-side design choice, not a parity gap. Not in this milestone |
| Project trust at the point of use (PC-20) | Not a parity gap. Tracked as PITRUSTPATHS-01 |
| `Notification` types other than `idle_prompt` | Pi has no permission prompt, and the extension runs no MCP client, so these types have no source |
| The `Interrupt` and `PreSkillShellCommand` events | Found by the research on 2026-12-14, outside the approved scope. GAPS-04 files them |

## Traceability

Filled by the roadmap.

| Requirement | Phase | Status |
| --- | --- | --- |
| HSRC-01 | Phase 2 | Complete |
| HSRC-02 | Phase 2 | Complete |
| HSRC-03 | Phase 2 | Complete |
| HSRC-04 | Phase 2 | Complete |
| HSRC-05 | Phase 2 | Complete |
| HSRC-06 | Phase 17 | Pending |
| HMAT-01 | Phase 4 | Complete |
| HMAT-02 | Phase 4 | Complete |
| HMAT-03 | Phase 4 | Complete |
| HEVT-01 | Phase 3 | Complete |
| HEVT-02 | Phase 3 | Complete |
| HEVT-03 | Phase 3 | Complete |
| HEVT-04 | Phase 3 | Complete |
| HEVT-05 | Phase 4 | Complete |
| HEVT-06 | Phase 4 | Complete |
| HEVT-07 | Phase 4 | Complete |
| HEVT-08 | Phase 4 | Complete |
| HEVT-09 | Phase 9 | Complete |
| HEVT-10 | Phase 16 | Complete |
| HVAR-01 | Phase 1 | Complete |
| HVAR-02 | Phase 1 | Complete |
| HVAR-03 | Phase 1 | Complete |
| HTYP-01 | Phase 1 | Complete |
| HTYP-02 | Phase 1 | Complete |
| HTYP-03 | Phase 11 | Complete |
| HTYP-04 | Phase 11 | Complete |
| HTYP-05 | Phase 12 | Complete |
| HTYP-06 | Phase 13 | Complete |
| HTYP-07 | Phase 14 | Complete |
| HTYP-08 | Phase 6 | Complete |
| FMRUN-01 | Phase 5 | Complete |
| FMRUN-02 | Phase 5 | Complete |
| FMRUN-03 | Phase 5 | Complete |
| FMRUN-04 | Phase 6 | Complete |
| FMRUN-05 | Phase 7 | Complete |
| FMRUN-06 | Phase 10 | Complete |
| FMRUN-07 | Phase 8 | Complete |
| FMRUN-08 | Phase 17 | Pending |
| AGFD-01 | Phase 15 | Complete |
| AGFD-02 | Phase 15 | Complete |
| GAPS-01 | Phase 17 | Pending |
| GAPS-02 | Phase 17 | Pending |
| GAPS-03 | Phase 17 | Pending |
| GAPS-04 | Phase 17 | Pending |
| GAPS-05 | Phase 17 | Pending |

**Coverage:**

- v1 requirements: 45 total
- Mapped to phases: 45
- Unmapped: 0

---

_Requirements defined: 2026-12-14_
_Last updated: 2026-12-14 after D-RG-02 removed the drafted requests to Pi itself_
