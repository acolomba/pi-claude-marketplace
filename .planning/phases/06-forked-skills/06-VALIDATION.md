---
phase: "6"
slug: "forked-skills"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-17"
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture, integration), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile <adapter or builtin> --format-options '{"colorsEnabled":false}' --name '^<title>$'`, read as passed only when it prints the line `1 scenario (1 passed)` |
| **Scenarios of a few features** | `npm run test:cucumber:profile -- --profile adapter <feature paths>` |
| **Feature lint** | `npm run check:features` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | one unit test file: under 30 seconds; one scenario: seconds once Pi's compile cache is warm, ten seconds or more cold; the one real background child: about 40 seconds per profile; a profile run over three to six features: a few minutes; `npm run check`: about 17 minutes on a quiet machine |

---

## Sampling Rate

- **After every task commit:** the task's `<verify>`: the owner test of each changed source file with the quick run command, then its direct coverage; for a task with scenarios, each new scenario by its anchored title and, where the task names them, the profile run over the features it touches
- **After every plan wave:** `npm run check` on the combined tree (the orchestrator runs it; a task never does)
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** about 30 seconds for a task whose `<verify>` runs unit tests only (06-03-T2, 06-03-T3, 06-07-T1, 06-07-T2, and the content gates of 06-09); a task with scenarios takes minutes, and 06-06-T1, which runs the real background child under both profiles, takes the longest

---

## Per-Task Verification Map

Each row below is one behavior that a task must prove. A Task ID is `<plan>-T<task number>`; each task's `<verify>` holds its exact commands, and each plan runs in its own wave, in sequence. "unit" means `node:test` cases only; "unit + cucumber" names the scenarios, and the unit-only parts of the same row say "Unit only".

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 06-01-T1, 06-02-T1, 06-04-T2, 06-06-T2 | 06-01, 06-02, 06-04, 06-06 | 1, 2, 4, 6 | FMRUN-04 | — | N/A | unit | `test/domain/fork-plan.test.ts`, `test/domain/fork-agent.test.ts`: the plan of a start (`context`, `agent`, `background`, the mode, and whether the skill still runs in the background), the agent mapping, and the task text of a skill and of a command | ✅ | ✅ green |
| 06-01-T1 | 06-01 | 1 | FMRUN-04 | T-06-03, T-06-05, T-06-07 | A result with terminal escapes shows as plain text; no rejection leaves a Pi handler; a fork with limits does not run unlimited | unit + cucumber | `features/skill/fork.feature`: a typed skill with `background: false` runs its body in a pi-subagents child, its result reaches the conversation, and the main model gets no call; in json mode the result is a message event; without pi-subagents the body runs in the session with a notice. Unit: `test/edge/fork-output.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, `test/index.test.ts` | ✅ | ✅ green |
| 06-01-T2 | 06-01 | 1 | FMRUN-04 | T-06-01, T-06-02, T-06-04 | A forged, late, or doubled answer changes nothing; every wait ends at its result, at the stop, or at `session_shutdown`, which also sends the cancel; no runtime agent stays registered | unit + cucumber | `features/skill/fork.feature`: no text shows `Command completed`; a failed child shows the first line of its error. Unit only: pi-subagents' eleven end statuses, the forged, late, and doubled answers, an unanswered start, `session_shutdown`, and one named case per emit that throws (the registration, the delegation, the cancel) in `test/platform/subagent-bus.test.ts` and `test/orchestrators/fork/run-fork.test.ts` | ✅ | ✅ green |
| 06-01-T2, 06-05-T3 | 06-01, 06-05 | 1, 5 | HTYP-08 | T-06-06, T-06-19, T-06-26 | A chain of forks ends at one level | unit + cucumber | `features/skill/fork.feature`: a fork inside a pi-subagents child runs in the child's own session with a notice; inside a fork's background child, the model's read of the fork's own skill gets Claude Code's refusal. A waiting fork's child ends a chain with no notice, because only the child entry of this extension loads there (T-06-19): nothing to observe, and 06-09 documents it | ✅ | ✅ green |
| 06-02-T1 | 06-02 | 2 | FMRUN-04 | T-06-08, T-06-09, T-06-10 | One fork cannot take the agent of another or collide with a configured agent | unit + cucumber | `features/skill/fork.feature`: `Explore` gives the read-only tools, a plugin agent its own tools, an agent that does not exist a general-purpose child, and an effort the child's thinking level. Unit: `test/orchestrators/fork/plugin-agent.test.ts` (the declared `<plugin>:<agent>` matched through `declaredAgentName` of the index row's `plugin` and `sourceAgent`; the cut and cleaned name of the debug line), `test/domain/fork-agent.test.ts` | ✅ | ✅ green |
| 06-02-T2, 06-05-T2 | 06-02, 06-05 | 2, 5 | FMRUN-04 | T-06-11 | N/A (the hooks of an installed plugin read what the user's own run holds) | unit + cucumber | `features/skill/fork.feature`: `SubagentStart` and `SubagentStop` with Claude Code's agent name; a failed fork runs `StopFailure` and not `SubagentStop`; a background child's hooks name its Claude agent. Unit: `test/bridges/hooks/observed-subagent.test.ts` (`agent_transcript_path` only when the file exists at that moment), `test/bridges/hooks/runtime.test.ts`. The main `Stop` after a waiting typed fork is not built (R8), a named difference that 06-09 records | ✅ | ✅ green |
| 06-03-T1, 06-03-T2 | 06-03 | 3 | FMRUN-04 | T-06-12, T-06-13, T-06-14, T-06-15, T-06-16, T-06-17, T-06-20 | A waiting fork's limits hold in its child; a child entry with no launch refuses every call; two forks of one skill keep apart | unit + cucumber | `features/skill/fork.feature`: a typed fork refuses in its child a tool that its `disallowed-tools` names. Unit only (06-03-T2): `test/fork-child.test.ts` (no launch, a slot of another shape, an unreadable name, a judge that throws, two forks of one skill, `Agent` refused for a launch with rules) and the check that the entry loads alone | ✅ | ✅ green |
| 06-03-T3 | 06-03 | 3 | FMRUN-04 | T-06-18 | A waiting fork with tool limits never shows the answer of a child whose entry did not load | unit | `test/orchestrators/fork/run-fork.test.ts`: the six named cases (the missing file with and without a rule, the missing mark at the first update and at the end, a marked launch, a fork with no rule and no mark); `test/fork-child.test.ts`: "a factory that throws while it registers leaves no mark" | ✅ | ✅ green |
| 06-04-T1, 06-04-T2 | 06-04 | 4 | FMRUN-04 | T-06-21, T-06-22, T-06-23 | A fork's limits apply in its child and never to the main session; a wait inside a tool's `execute` or a `tool_result` handler ends | unit + cucumber | `features/skill/fork.feature` and `features/slash-command/fork.feature`: the model's read of a waiting fork gets the child's result in place of the file; a typed command with `background: false` runs in a child; `run_plugin_command` for a command that forks waits and gets the result. Unit: `test/edge/skill-read.test.ts`, `test/edge/command-tool.test.ts`, `test/orchestrators/skill-invocation.test.ts` | ✅ (existing pairs) / ✅ (`features/slash-command/fork.feature`) | ✅ green |
| 06-05-T1 | 06-05 | 5 | FMRUN-04 | T-06-24, T-06-25, T-06-27 | A background child keeps the fork's limits, and refuses every call when its bindings cannot be read | unit + cucumber | `features/skill/fork.feature`: a fork's background child refuses a tool that its bindings limit, and every tool when they cannot be read. Unit: `test/orchestrators/fork/fork-launch.test.ts` (`readForkBinding`, `withForkRules`), `test/index.test.ts` | ✅ | ✅ green |
| 06-06-T1 | 06-06 | 6 | FMRUN-04 | T-06-28, T-06-31, T-06-32 | A background launch reaches a child that holds its limits; bindings too large to arrive whole fail before anything registers | unit + cucumber (the real-child scenario is `@mcp`, under both profiles) | `features/skill/fork.feature`: the one real background child runs under its Claude agent's name, refuses a tool its limits name, and wakes the model with pi-subagents' notice; a default fork without pi-subagents runs in the session with a notice. Unit only: the 16384 and 16385 byte cases, and the forged, late, and doubled replies and completions | ✅ | ✅ green |
| 06-06-T2, 06-06-T3 | 06-06 | 6 | FMRUN-04 | T-06-29, T-06-30 | Each background registration goes exactly once; a launch wait ends at the stop or at `session_shutdown` | unit + cucumber | `features/skill/fork.feature` with the launch stand-in: a second typed start of a skill whose fork still runs in the background waits for its child; the model's read of a background fork gets Claude Code's launch text (a guard with a recorded mutation). Unit only: a spawn that pi-subagents refuses, a reply that never comes, the named case of a throwing spawn emit, late and doubled completions, and the launch text of a typed command and of `run_plugin_command` | ✅ | ✅ green |
| 06-07-T1 | 06-07 | 7 | FMRUN-04 | T-06-33 | A fork's result reaches print output only through the notify path (IL-2) | unit | `test/edge/fork-output.test.ts` (print mode emits one `fork-result` notice) and the notification, schema, and catalog tests of the new kind | ✅ (the notification tests) / ✅ (`test/edge/fork-output.test.ts`, from 06-01) | ✅ green |
| 06-07-T2 | 06-07 | 7 | FMRUN-04 | T-06-34 | Escape stops only a waiting typed fork, and the listener goes at every end | unit | `test/edge/fork-wait-ui.test.ts`: the lone Escape byte, an arrow key, each mode other than tui, no UI, a subscribe that throws, a double close | ✅ | ✅ green |
| 06-08-T1 | 06-08 | 8 | FMRUN-04 | T-06-35 | A `context` value shows quoted in its install line | unit + cucumber | `features/skill/fork.feature`: installing a plugin whose skill sets a context other than fork names the value; the two frontmatter features stop naming the three fields as dropped. Unit: `test/domain/invocation-frontmatter.test.ts` and the stage tests | ✅ | ✅ green |
| 06-08-T2 | 06-08 | 8 | FMRUN-04 | T-06-36, T-06-37 | A forged `forkCount` fails the record's schema | unit + cucumber | `features/skill/fork.feature`: install and list name the missing companion for a plugin whose skill forks. Unit: `test/domain/components/hooks/pi-subagents-need.test.ts`, `test/persistence/state-io.test.ts` (0, -1, 1.5, and "1" refused), and the paired test of each changed call site | ✅ | ✅ green |
| 06-09-T1, 06-09-T2, 06-09-T3 | 06-09 | 9 | FMRUN-04, HTYP-08 | T-06-38, T-06-39, T-06-40 | No machine path is published, and each cited scenario line is a scenario title | content gates | the `<verify>` of each task: the research document and its two Not verified lists, the cited scenario lines, the corrected SAGAP-01 reason, the backlog entries, the decision rows, and the codebase documents | ✅ (the research document) | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Behaviors with no scenario

Each behavior below has unit tests only. The reason is either a limit of Pi or of the harness, or that a scenario of this phase already runs the same user-visible path.

| Behavior | Task | Why no scenario | Unit tests |
|----------|------|-----------------|------------|
| Escape and the status line of a waiting typed fork | 06-07-T2 | the harness drives Pi over RPC and has no terminal input; RPC mode has no stop (R9) | `test/edge/fork-wait-ui.test.ts` |
| The print-mode notice of a typed fork | 06-07-T1 | in `-p`, Pi gives an extension no output, so no scenario can read the notice (R7); the json message event is a scenario of 06-01 | `test/edge/fork-output.test.ts` |
| A launch that pi-subagents refuses | 06-06-T1, 06-06-T2 | the stand-in answers every spawn with success; a refused launch ends through the failed-fork message that the child-error scenario of 06-01 shows | `test/orchestrators/fork/run-fork.test.ts`, `test/platform/subagent-bus.test.ts` |
| A launch reply that never comes, and `session_shutdown` during a wait | 06-01-T2, 06-06-T2 | the wait then ends only at Escape or at the session's end, and a scenario can observe neither in RPC mode | `test/orchestrators/fork/run-fork.test.ts` |
| A second start after `/reload` (R10) | 06-06-T2 | the running table lives in memory, and each load builds a new runner with an empty table | `test/orchestrators/fork/run-fork.test.ts` (`endAll` empties the table) |
| The 16 KiB boundary of the bindings | 06-06-T1 | unit cases sized to the byte, a multi-byte rule included | `test/orchestrators/fork/fork-launch.test.ts` |
| The child entry's fail-closed cases | 06-03-T2 | the registry and the entry's state live inside Pi's process, where a scenario cannot write | `test/fork-child.test.ts` |
| A waiting fork's child whose entry did not load | 06-03-T3 | making the entry fail to load would change the extension under test for every scenario of the run | `test/orchestrators/fork/run-fork.test.ts`, `test/fork-child.test.ts` |
| A forged, late, or doubled answer on the bus, and an emit that throws | 06-01-T2, 06-06-T1, 06-06-T2 | a scenario would need a second extension that forges answers; the bus fake drives each shape | `test/platform/subagent-bus.test.ts`, `test/orchestrators/fork/run-fork.test.ts` |

---

## Wave 0 Requirements

No task installs a framework. The files below do not exist yet, and each lands with the task that needs it, in the same commit as its consumer (the commit hook runs direct coverage and dead-code checks on staged pairs).

- [x] The pairs of the fork plan and the agent definitions (`domain/fork-plan.ts`, `domain/fork-agent.ts`), the runner and its parts (`orchestrators/fork/run-fork.ts`, `fork-launch.ts`, `plugin-agent.ts`), the output and the wait UI (`edge/fork-output.ts`, `edge/fork-wait-ui.ts`), the hooks observer (`bridges/hooks/observed-subagent.ts`), and the child entry (`fork-child.ts` with `test/fork-child.test.ts`), each in the plan that first needs it (06-01 to 06-07)
- [x] `test/platform/subagent-bus-fake.ts`: answers registration and delegation and emits raw payloads (06-01); answers spawn and emits a completion (06-06)
- [x] Harness: the scripted model serves a delegation child (06-01); the step that starts a background child with extension bindings (06-05); `runRealFork` and `projectSubagentNotice` (06-06); `features/lib/subagent-launch-stand-in.ts`, which answers registration, spawn, and delegation and never completes a background run (06-06)
- [x] `features/skill/fork.feature` (06-01) and `features/slash-command/fork.feature` (06-04)

---

## Manual-Only Verifications

Every behavior of the phase has an automated test. One of them has no test against a real terminal, so the verification of the phase asks for one manual check (`06-UAT.md`, test 1).

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| A lone Escape stops a waiting typed fork in the terminal | FMRUN-04 | Unit tests drive a fake terminal input (`test/edge/fork-wait-ui.test.ts`); no scenario can send a key over RPC | In a real Pi terminal with pi-subagents, type a skill with `context: fork` and `background: false`, and press Escape once while it waits. The wait ends, the conversation holds `[Request interrupted by user]`, and the footer status goes away. |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [ ] Feedback latency < 30s: holds for the unit-only tasks named under Sampling Rate; a task with scenarios takes minutes
- [x] `nyquist_compliant: true` set in frontmatter (audit 2026-12-18); the latency item above stays open by design, because a task with scenarios takes minutes

**Approval:** validated 2026-12-18

---

## Validation Audit 2026-12-18

| Metric | Count |
|--------|-------|
| Gaps found | 5 |
| Resolved | 5 |
| Escalated | 0 |

Method: each clause of FMRUN-04 and HTYP-08 and each map row was matched to its tests, then 34 source lines of the phase were broken one at a time and the owner tests run (31 failed as they should; 3 survived: the launch reset in `fork-child.ts`, the empty-entry filter in `fork-agent.ts`, and the declared-name check in `plugin-agent.ts`). Each survivor, and the two scenario-less paths, got a test that fails when the line breaks.

| Gap | Requirement | Was | Now |
|-----|-------------|-----|-----|
| A typed command that forks with no `background` value launches in the background and names its run | FMRUN-04 | unit only, listed above as "no scenario" | `features/slash-command/fork-background.feature`, first scenario (fails when the lane is always `wait`) |
| `run_plugin_command` for a command that forks in the background returns Claude Code's launch text | FMRUN-04 | unit only | same feature, second scenario (fails when the tool passes mode `print`) |
| A second run of a fork child whose agent name has no launch must refuse every call | FMRUN-04 (T-06-14) | PARTIAL: the reset of the previous launch at `before_agent_start` was not proven | `test/fork-child.test.ts`, "a second run of a child whose agent name has no launch refuses every call after a first run that had one" |
| A fork's `agent` value that shares a row's namespace but not its plugin or agent name must not take that row | FMRUN-04 (T-06-08) | PARTIAL: only nested rows were tried, so the declared-name check was unproven | `test/orchestrators/fork/plugin-agent.test.ts`, "the name ... does not take the agent of the top-level row demo:reviewer" |
| Empty entries of an agent file's comma lists | FMRUN-04 | PARTIAL | `test/domain/fork-agent.test.ts`, "drops the empty entries of a comma list" |

HTYP-08: covered. The marker (`PI_SUBAGENT_CHILD`) and the one-level depth are proven by `run-fork.test.ts` (inline in a child, refusal for the binding's own skill, an unreadable binding, the marker values) and by the two scenarios of `features/skill/fork.feature` for a child and a fork's background child.

Entries left in "Behaviors with no scenario" judged out of reach: Escape and the status line (no terminal input over RPC), the print-mode notice (Pi gives `-p` no output), the child entry's fail-closed cases (state inside Pi's process), a forged or late bus answer, and the 16 KiB bound. A launch that pi-subagents refuses could get a scenario if the stand-in learned to refuse; the failed-child scenario shows the same user text, so it is a judgment call, not a gap.
