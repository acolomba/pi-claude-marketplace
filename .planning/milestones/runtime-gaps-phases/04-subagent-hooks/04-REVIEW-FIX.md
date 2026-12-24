---
phase: 04-subagent-hooks
fixed_at: 2026-12-16T17:50:00Z
review_path: .planning/phases/04-subagent-hooks/04-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 4: Code Review Fix Report

**Fixed at:** 2026-12-16
**Source review:** `.planning/phases/04-subagent-hooks/04-REVIEW.md`
**Iteration:** 1

**Summary:**

- Findings in scope: 9 (WR-01 to WR-05, IN-01 to IN-04, all by the brief's rulings)
- Fixed: 9
- Skipped: 0
- Also done: one flaky test of this phase fixed (found during IN-03), and the 400 probe recorded in section 5 of `04-UPSTREAM-PROBE.md`

All edits and commits ran in the main checkout of `features/runtime-gaps` (no worktree), so every check result below is reproducible from this tree.

## Fixed Issues

### WR-01: A PreToolUse rewrite of a non-Agent `subagent` call can turn it into a single-child call that no Agent hook saw

**Status:** fixed: requires human verification (the rule is a logic condition)
**Commit:** ad4edc78
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts`, `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts`, `test/bridges/hooks/event-adapters.test.ts`, `test/integration/hooks-result-boundary.test.ts`, `features/hook/agent-tool.feature`, `docs/hooks-compatibility.md`
**Applied fix:** `adaptToolCallMutation` ignores an accepted rewrite when the call was not an Agent call, its tool is named `subagent`, the new input differs, `isAgentSubagentCall` says the new input starts one child, and the tool view proves the tool is pi-subagents' own. It then shows the notice that other ignored rewrites show (`PreToolUse:subagent ignored input rewrite (value)`). A foreign tool named `subagent` keeps its rewrite (D-RG4-01). The adapter context carries the tool view's `agentTool` check; `runEditPreflight` takes the adapter base as one argument to stay within `max-params`.
**Other directions checked:**

- A rewrite of a counted Agent call cannot start an unseen child: the single-call decoder writes only `task`, `agent`, `async`, and `model` onto an input that already starts one child, refuses other keys, and leaves `action`, `workflow`, `tasks`, and `chain` absent. A changed agent or `run_in_background` is the same counted call, as in Claude Code (probe p3).
- A rewrite of `subagent_launch` changes only `task`, and only when the launch has no `resume`.
- A rewrite of a management call into a workflow, `tasks`, or `chain` call applies: each child of those still passes `subagent_launch`, so the Agent hooks see it, except for the gaps already named (SAGAP-03 runners, SAGAP-07 an allowlist without `subagent_launch`). A rewrite into `action: "resume"` matches what the model can call directly and is not an Agent call (D-RG4-02).

**Tests and scenarios:** three unit cases in `event-adapters.test.ts` (ignored for the proved tool, applied for a foreign tool, applied with no source read for a rewrite into a workflow); the scenario "A PreToolUse hook cannot turn another subagent call into an Agent call that no Agent hook saw" in `features/hook/agent-tool.feature` (a `*` hook rewrites `{"action":"list"}` into a single start, a second hook guards `Agent`, and no child starts).
**Red evidence:** `04-fix-WR-01-red-unit.txt` (the unit case failed on the old code); `04-fix-WR-01-red.txt` and `04-fix-WR-01-red-final-scenario.txt` (the scenario failed on the old code: a child model call with the rewritten task, then a model call past the end of the script); green `04-fix-WR-01-green.txt`. All in the session scratchpad.

### WR-02: A transient read failure of `package.json` turns the Agent guards off for the rest of the bridge load

**Status:** fixed
**Commit:** f080b776
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts`, `test/bridges/hooks/agent-tool-source.test.ts`
**Applied fix:** a read refused for a reason other than a missing file now has its own verdict, `package.json read failed`. It answers foreign for that ask, writes the debug line, and removes the cached answer, so the next ask reads again. Asks of one path that overlap share the one read. A truncated read keeps `unreadable package.json` and stays cached.
**Tests:** "a failed read answers foreign for that ask only, and the next ask reads again" (answers false, then true, then true, with two reads); "two asks of one path at once share one failed read"; the directory and FIFO rows now expect the new verdict.
**Red evidence:** `04-fix-WR-02-red.txt` (3 of 16 failed on the old code).

### WR-03: Test titles cite ruling number R9

**Status:** fixed
**Commit:** 44af13c7
**Files modified:** `test/bridges/hooks/subagent-lifecycle.test.ts`
**Applied fix:** the three titles start with `HEVT-07:`. A search of `git diff af5cc617..HEAD` over source comments, test titles, and scenarios for `\bR[0-9]+\b` as a ruling number found no other case.

### WR-04: Edited comments state counts and inventories

**Status:** fixed
**Commit:** 7754b480
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts`, `extensions/pi-claude-marketplace/index.ts`, `extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts`
**Applied fix:** removed the `pi.on` counts ("17 call sites", "15 names"), the arm count of the `IfPredicate` union, and the compile-path count, in the comments this phase edited. Counts in comments the phase did not edit stay.

### WR-05: Ordering tests use fixed 100 ms sleeps across real file I/O

**Status:** fixed
**Commit:** 84b69955
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts`, `test/bridges/hooks/subagent-lifecycle.test.ts`, `test/bridges/hooks/event-router.test.ts`
**Applied fix:** `createSubagentLifecycle` takes the session header reader as a defaulted last parameter (`readHeaderId = readSessionHeaderId`), as `resolveChildRootSession` already does. The held executor settles a promise when the held run begins, and its header reader records each read. The tests wait for that event: a start that does not wait reaches its header read with no file read before it, so the record shows it before the held run begins. The router test records the end and the launch in one list and compares their order after the release. No fixed sleep remains in the tests this phase added.
**Mutation runs (not committed), three runs each, the same cases failed every time:**

- the wait of a running child for the ends of its workflow call removed: 5 order tests failed
- the generation check after the header read removed: the bridge-load test failed
- the lifecycle's launch wait removed: the `beforeLaunch` test failed
- the router's wait before the PreToolUse hooks removed: the router test failed

**Red evidence:** `04-fix-WR-05-red.txt` (all twelve mutation runs and two diffs); script `04-fix-WR-05-mutate.py`. The changed tests passed five full-file runs in a row.

### IN-01: The SubagentStart and SubagentStop rows of `MATCHED_NAME_FIELDS` are never read

**Status:** fixed
**Commit:** 5d95d9bd
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts`
**Applied fix:** `NameRuleEvent` is now the name-rule events within `CompositeDispatchEvent`, so the record holds only the `UserPromptExpansion` row, and `isNameRuleEvent` takes a `CompositeDispatchEvent`. TypeScript accepted it with no cast. The comment says the subagent events compare their agent type in their own dispatch.

### IN-02: `subagent_launch` literal is defined twice

**Status:** fixed
**Commit:** 61086fe7
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts`
**Applied fix:** imports `SUBAGENT_LAUNCH_TOOL_NAME` from `./mcp-tool-view.ts` and deletes the local `LAUNCH_TOOL_NAME`.

### IN-03: The 64-entry cap can still drop an entry and restart an ended workflow child

**Status:** fixed: requires human verification (a state-handling change)
**Commit:** 859f93fd
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts`, `test/bridges/hooks/subagent-lifecycle.test.ts`, `docs/hooks-compatibility.md`
**pi-subagents 0.89.2:** `maxSubagentSpawnsPerRun` caps the children admitted in one top-level run tree, default 64 (`src/shared/types.js:211-220`, `docs/configuration.md:499-509`). The environment, the config, or a workflow call can raise it to any positive safe integer. So one workflow can have more than 64 children.
**Applied fix:** the observer keeps the entries of each call together (`Map<toolCallId, Map<childId, entry>>`) and caps the number of calls at 64. A new call past the cap drops the oldest call with all its children and writes `dropped the oldest foreground call of 64`. A call whose result never comes still leaves at the 65th later call, and pi-subagents' own budget bounds one call's children. A workflow's result removes its call. The compatibility page says a workflow call counts once.
**Tests:** "each of the 70 children of one workflow starts once and ends once, and a stale running row starts no ended child again"; "the 65th call drops a workflow call that has no result with all its children"; the existing 65th-call case with the new debug text.
**Red evidence:** `04-fix-IN-03-red.txt`: on the old code `child-0` started twice and `child-1` to `child-5` lost their SubagentStop.

### IN-04: The `plugin-enabled` comment in reconcile/notify.ts says no dependencies are plumbed

**Status:** fixed
**Commit:** bf098fe6
**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts`
**Applied fix:** the paragraph is one line: `enabledRowFromOutcome` derives the dependencies with `enableRowDependencies`. The review's suggested `(WR-06, HMAT-01)` was left out: WR-06 is a finding number, and HMAT-01 is the Agent matcher requirement, not this row.

## Also fixed

### A flaky test of this phase

**Commit:** 67e79312
**Files modified:** `test/bridges/hooks/subagent-lifecycle.test.ts`
"an end row whose session file holds no assistant message leaves the text and the error out" ends two workflow children in one update and expected SubagentStop before StopFailure. The two ends run at once and each reads its own session file, so the order changes. It failed 2 of 16 runs on the tree before IN-03. The test now sorts the runs by plugin before it compares them; 20 runs passed.

## The error type of an HTTP 400 (probe)

**Commit:** 10f271a0 (`04-UPSTREAM-PROBE.md`, section 5, runs p14 to p17)
Sandboxed runs of Claude Code 2.1.347 (`unshare -rnm`, tmpfs over the home directory, `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, loopback stub, dummy key, no request off the machine). Scripts and outputs: `04-fix-400-probe/` in the session scratchpad.

| Run | Lane | Body | `StopFailure` error |
|---|---|---|---|
| p14 | main | `{"type":"error","error":{"type":"invalid_request_error","message":"probe stub error"}}` | `unknown` |
| p15 | main | `{"error":{"message":"probe stub error"}}` (the earlier pi-subagents probe's body) | `unknown` |
| p16 | subagent | the API form | `unknown` (child), then `unknown` (main) |
| p17 | subagent | the earlier body | `unknown` (child), then `unknown` (main) |

`classifyStopFailure` gives `invalid_request` for each of these texts (`API Error: 400 probe stub error`, `400: {"message":"probe stub error"}`). Claude Code gives `unknown` in the main session too, so the difference is older than this phase: it is the `400` and `invalid request` row of the D-88-02 table, which D-BG-304 pins in a scenario with `Invalid request (400)` and P3-DC-04 keeps. The probe proves one message only and does not show which 400s Claude Code calls `invalid_request`, so the fix is not small and proven. No code changed; the difference is reported. The review's guess that the stub's body caused `unknown` is wrong: the API form gives `unknown` too.

## Verification

All checks ran in the main checkout of `features/runtime-gaps` at 10f271a0, with `scripts/isolated-pi-home.mjs` for the unit tests.

- `npm run check:static`: passed (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features).
- Direct coverage passed for `agent-tool-source.ts`, `event-adapters.ts`, `dispatch.ts`, `event-router.ts`, `subagent-lifecycle.ts`, and `orchestrators/reconcile/notify.ts`.
- `test/index.test.ts` with `test/integration/hooks-result-boundary.test.ts`: 63 pass, 0 fail.
- `npm run test:cucumber:profile -- --profile adapter features/hook features/plugin/subagent-child.feature`: 448 scenarios and 6049 steps passed (seed 806121).
- Every commit passed its pre-commit hook, and the tree was clean after each.

## Second round

Three jobs after the second review pass, on HEAD `a841e44e`. All work and checks ran in the main checkout (no worktree).

### Job 1: a launched workflow child that ends before an update shows it running

**Status: fixed: requires human verification** (a logic change in the lifecycle). Commit 5c0a27ad `fix(hooks): start a launched workflow child that ends before an update`.

- **Cause, confirmed.** The lifecycle started a workflow child only at a running row with `activity`. pi-subagents shows `activity` only while the child's in-process progress runs, and sends rows at most every 100 ms. In a real run on a quiet machine the right child of the chain showed `activity` once, 34 ms before its `failed` row; under 36 busy loops on 28 cores the window was 38 to 57 ms and the runs passed. Two new unit cases failed on the old code (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-chain-red-unit.txt`). The red run of the scenario is the coordinator's full check, kept with the unit run in `/tmp/claude-1000/s/146450685420/scratchpad/04-fix-chain-red.txt`.
- **Keys, from the pi-subagents 0.89.2 source.** A child's `runs.run` key is its `subagent_launch` `key`, its rows' `childId`, and its result entry's `workflowKey`: `task-<n>` for `tasks` and `parallel`, `step-<n>` or `step-<n>-<m>` for a chain, `run` for `/run`, `prompt-<n>-<name>` for `/prompt-workflow`, and the script's own keys. Keys are unique per workflow run. A reused or reattached child of a resumed workflow returns before the approval, so it has no launch record. A child with `resume` on its item passes the approval and runs as a new child. A nested workflow's launches and rows reach the child session's handlers, not the parent's. A `runs.host` command step has no launch and no row.
- **The rule.** A passed `subagent_launch` (pi-subagents' own, not an error, with a `parentToolCallId`, a `key`, and a non-empty `agent`) is recorded under its parent call. A first-seen end row, or a `results` entry, of such a child starts it just before its end event when its `runId` was not announced on `subagent:async-started`. A blocked or refused launch is an error, so it records nothing. A running row without `activity` still starts nothing, and a child with no launch record keeps the old rule (SAGAP-07).
- **The runner sign.** A runner child's run is announced when its runner starts, before the child can end, so an end row with an unannounced run is an in-process child. A running row is no sure sign: the launch observer sends a runner child's first rows before `runAsyncPath` emits the announcement. Proof: the real runner scenario passed (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-runner-green.txt`), and failed with the background-run check removed from the new rule, because the main session then ran SubagentStart and SubagentStop for the runner children (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-runner-mutation.txt`).
- **Runs of the anchored chain scenario** (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-chain-run-1.txt` to `-10.txt`): all 10 passed. Runs 1 to 6 idle (load average 1.2 to 2.9 at start, 37 to 39 s); runs 7 to 10 each under 36 `timeout 70` busy loops that the script started and that ended on their own (load average 5.2, 23.5, 28.5, 28.9 at start; 72 to 75 s).
- **Whole files:** `features/plugin/subagent-child.feature` and `features/hook/agent-tool.feature`, 36 scenarios and 459 steps passed (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-features.txt`, load about 25 at start).
- **Documents:** the hook document's limit line and SAGAP-02, the research table row, the SAGAP-02 backlog entry, R19 in `04-CONTEXT.md`, and the architecture map; the Follow-up of `04-08-SUMMARY.md` has a third section with the cause, the keys, the runs, and the questionable decisions.

### Job 2: the second-pass findings

| Finding | Status | Commit | Change |
| --- | --- | --- | --- |
| R2-IN-01 | fixed: requires human verification | b9360513, ee890385 | Each update of a followed call, and each passed launch, moves the call last, so the cap drops the call idle longest. The module comment claims an ended child never starts again only while its call is followed, and says a dropped live call comes back as a new call. Two unit cases failed without the move (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix-R2-IN-01-red.txt`, `/tmp/claude-1000/s/146450685420/scratchpad/04-fix-R2-IN-01-red-claim.txt`). The page's cap sentence says which call is dropped. |
| R2-IN-02 | fixed | 516f24cc | A `Set` of logged paths: one debug line per path and bridge load, and each ask still reads again. The new case failed on the old code (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix-R2-IN-02-red.txt`). |
| R2-IN-03 | fixed | e190af39 | The sentence ends "except where Guards that cannot see a child applies (SAGAP-03, SAGAP-07)". |
| R2-IN-04 | fixed | c3531423 | HEVT-07 for the cap, OBS-01 for the error class, D-RG4-04 for the bus, in the comments and in the titles of `subagent-lifecycle.test.ts` and `subagent-bus.test.ts`. IDs from before this phase stay. |

### Job 3: the security audit notes

- **T-04-41 (fixed, commit f52b9c33).** Checked against pi-subagents 0.89.2: `public-execution.js` refuses a top-level `resume` ("Top-level resume execution is not available"), and `isAgentSubagentCall` answers false for any non-empty `action`. The code stays. The page, the research notes, and the D-RG4-02 row now say that `action: "resume"` and `action: "steer"` are management calls named `subagent`, that no `Agent` guard sees their message, as none sees Claude Code's `SendMessage` (`04-UPSTREAM-PROBE.md` section 5), and that a workflow launch that resumes a child still passes PreToolUse as `Agent`. The guards section has a resume and steer point, and its opening sentence now claims a guard only for each `subagent` call that starts one child. `agent-call.test.ts` has cases for both actions with an `agent`. No other text in `docs/`, `PROJECT.md`, `BACKLOG.md`, `04-CONTEXT.md`, or the source made the claim.
- **NT-1 (fixed, commit f52b9c33).** Confirmed in the source: RPC `spawn` (`rpc.js`, always `async: true`), `/run` and `/prompt-workflow` (`slash-commands.js`, `prompt-workflows.js`, a command context with no `executeTool`), and a `prompt-template:subagent:request` delegation (`prompt-template-bridge.js`, `foregroundOnly`) start a child with no tool call. The guards point and SAGAP-07 name them. None runs SubagentStart or SubagentStop in the main session. A single child of RPC `spawn` runs in a runner and runs its own events. A child of `/run` or `/prompt-workflow` does too by default, and runs neither event when it runs in pi's own process. A delegation's child runs neither (SAGAP-04).
- **NT-5 (fixed, commit 3038726c).** A new scenario runs the R6 background workflow under a denying PreToolUse hook on `Agent`: the hook sees the child's launch as `Agent`, and no model call holds the child's task. It passed with no source change, three more times alone (`/tmp/claude-1000/s/146450685420/scratchpad/04-nt5-green-1.txt` to `-3.txt`), and failed with the launch rule of `agentToolCheck` turned off (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix-NT-5-red.txt`). A new step waits for the hook runs and for the model calls that pi-subagents' two completion notices start. A probe (`/tmp/claude-1000/s/146450685420/scratchpad/04-nt5-probe.feature.txt`, outputs `/tmp/claude-1000/s/146450685420/scratchpad/04-nt5-probe-inprocess.txt` and `-2.txt`) showed that an in-process child of a background workflow runs (model call 3 held its task) and that no SubagentStart, SubagentStop, or StopFailure ran anywhere. The page names that limit in the main-session list and under SAGAP-02, as do the research table and the backlog.
- **NT-2, NT-3, NT-4, NT-6, NT-7, NT-8:** accepted, nothing changed.

### Checks before this report

- `npm run check:static`: passed (`/tmp/claude-1000/s/146450685420/scratchpad/04-final2-static.txt`).
- Direct coverage passed for `subagent-lifecycle.ts`, `agent-tool-source.ts`, `subagent-bus.ts`, and `agent-call.ts`.
- `test/index.test.ts` with the lifecycle, source, bus, agent-call, and router tests: 578 pass, 0 fail.
- `npm run test:cucumber:profile -- --profile adapter features/hook features/plugin/subagent-child.feature`: 449 scenarios and 6064 steps passed (seed 463032, load 5.0 at start and 9.7 at end).
- Every commit passed its pre-commit hook, and the tree was clean after each.

### Questionable decisions

- **A launched child that ends before any `activity` starts at its end,** just before its end event, so its SubagentStart runs after it finished. No sure sign tells an in-process child from a runner child at a running row.
- **No new scenario for job 1.** A chain child that fails at its first model call still showed `activity` in two runs on the old code, so it was not red, and the anchored chain scenario stays the behavioral proof.
- **A launch counts as passed when its `tool_result` says so.** An extension whose `tool_result` handler runs later could still turn it into an error; the record then goes unused. Not seen.
- **The NT-5 step waits for a fixed number of model calls (4),** because pi-subagents sends two completion notices, one for the child and one for the workflow. If a later pi-subagents merges them, the scenario fails with an unused step and needs a new count.
- **A job 3 commit is `docs` with a unit case,** because T-04-41 changed only texts, and the case pins the code that the texts now describe.

---

_Fixed: 2026-12-16_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
