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

---

_Fixed: 2026-12-16_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
