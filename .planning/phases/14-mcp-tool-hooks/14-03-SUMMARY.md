---
phase: 14-mcp-tool-hooks
plan: "03"
subsystem: hooks
tags: [http-hooks, once, post-compact, skill-hooks]
requires:
  - phase: 11-http-hooks
    provides: The HTTP executor and its failure policy
  - phase: 10-skill-frontmatter-hooks
    provides: The spend of a skill's once hook through `succeeded`
provides:
  - A skill's HTTP hook with once sends one request after a success
  - The notice after /compact lists each PostCompact HTTP hook
  - ended-result.ts, the shared end of a hook that waits for its answer
affects: [14-05, 14-09, 14-12, 14-13, 14-15]
tech-stack:
  added: []
  patterns:
    - "An executor that waits for its answer ends a success through endedResult and a failure through requestFailure."
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts
    - test/bridges/hooks/ended-result.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
    - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
    - test/bridges/hooks/http-exec.test.ts
    - test/bridges/hooks/dispatch.test.ts
    - features/skill/hooks.feature
    - features/hook/compaction.feature
    - docs/hooks-compatibility.md
    - docs/research/claude-http-hooks.md
    - docs/research/claude-skill-hooks.md
key-decisions:
  - "The body of a successful PostCompact reply shows as the server wrote it, as in Claude Code. Only the address and the failure pass through the redactor."
requirements-completed: []
coverage:
  - id: D1
    description: A skill's HTTP hook with once sends one request over two tool calls, and any end but a success keeps it.
    requirement: HTYP-07
    verification:
      - kind: e2e
        ref: "features/skill/hooks.feature#A skill's once HTTP hook sends one request over two tool calls"
        status: pass
      - kind: unit
        ref: test/bridges/hooks/ended-result.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: The notice after /compact lists each PostCompact HTTP hook with its address and its end.
    requirement: HTYP-07
    verification:
      - kind: e2e
        ref: "features/hook/compaction.feature#After a manual compaction the notice lists each PostCompact HTTP hook"
        status: pass
      - kind: unit
        ref: test/bridges/hooks/http-exec.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: The guide and the research pages agree with the measured behavior.
    requirement: HTYP-07
    verification:
      - kind: other
        ref: Task 3 verify command in 14-03-PLAN.md
        status: pass
    human_judgment: false
actuals:
  tokens: 12275
  tasks: 3
  commits: 3
plan_head_before: f13abee6a5e9145c1609e9c0c0ed19dd1b004bd8
plan_head_after: b41b8b13b1009b7fcdfa654ae5e203bdacee7788
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 03: Shared Hook End Summary

A skill's HTTP hook with `once: true` now stops after its first success, and the notice after `/compact` lists every `PostCompact` HTTP hook with its address and its end.

## What was built

- `ended-result.ts` owns the end of a hook that waits for its answer. `endedResult` and the private `withOnceSuccess` moved there from `dispatch-exec.ts` with no change to their text. `requestFailure` is new. It asks `onFailureBlock`, except on the six events that a failure never blocks, and ends through `endedResult`.
- `http-exec.ts` ends each usable 2xx reply through `endedResult` and each failure through `requestFailure`. A stale or cancelled request still returns the plain `noop`.
- `PostCompact` reads its reply with `normalizeClaudeStdout`, so the reason of a block reaches its line. `Notification`, `StopFailure` and `SessionEnd` still drop the decision of a reply.
- A plugin's own HTTP hook still ignores `once`. The scenario "An HTTP hook ignores async and once on two tool calls" in `features/hook/http.feature` passes unchanged with two requests.

## First failures

Both scenarios ran on the code of the base commit, before any source change.

"A skill's once HTTP hook sends one request over two tool calls" got a second request:

```text
AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
+   [
+     'POST',
+     '/guard',
+     ... "tool_input":{"command":"echo two"},"tool_use_id":"{tool use 2}"}'
+   ]
1 scenario (1 failed)
```

"After a manual compaction the notice lists each PostCompact HTTP hook" got no notice:

```text
+ expected - actual
-[]
+[
+  { "kind": "hook-notice" ... "text": "PostCompact [http://{http hook host}/message] completed successfully: ...
1 scenario (1 failed)
```

The unit cases failed first too. For the first task, 4 cases of `http-exec.test.ts` failed: three replies and the observed event had no `succeeded`. For the second, 6 `PostCompact` cases of that file failed for lack of `postCompactRun`, and `ended-result.test.ts` failed because `requestFailure` did not exist.

## Commands

Node v26.15.1.

| Task | Command | Exit |
| --- | --- | --- |
| 1 | Unit tests of ended-result, http-exec and dispatch-exec | 0 |
| 1 | Direct coverage of the three pairs | 0 |
| 1 | `typecheck`, `fallow`, `check:features` | 0 |
| 1 | Cucumber, adapter, `--name "once"`: 11 scenarios | 0, after the fix under Deviations |
| 2 | Unit tests of ended-result, http-exec and dispatch | 1 at first, see Deviations |
| 2 | All of `test/bridges/hooks/*.test.ts`: 3051 cases | 0 |
| 2 | Direct coverage of the two pairs | 0 |
| 2 | `typecheck`, `fallow`, `check:features` | 0 |
| 2 | Cucumber, adapter, compaction and HTTP answers: 56 scenarios | 0 |
| 3 | The document check of the plan and `git diff --check` | 0 |

The commit hook ran `npm run check:commit` for the first two commits and passed.

## Commits

- `9c403724` fix(hooks): spend a skill's once HTTP hook after its first success
- `4edc9d45` fix(hooks): list PostCompact HTTP hooks in the notice after /compact
- `b41b8b13` docs: correct once and PostCompact for HTTP hooks

## The prompt and agent executors

- `agent` is right in both respects. An `ok: true` verdict sets `succeeded`, and a denial or a failure does not (`dispatch-agent.ts`). It marks a plugin's hook too, but `spendOnceHooks` spends only the slots of a skill, so a plugin's hook stays. `features/hook/agent-install.feature` covers the skill.
- `prompt` never sets `succeeded`, so a skill's prompt hook with `once: true` runs on every matching event. This is probably a third defect of the same kind. The Claude Code documents say that skill hooks honor `once`, with no exception for a type, but no run measured it for `prompt`. The guide states the present behavior ("These checks can incur charges again on later events, even with `once: true`"), and no decision row or scenario does. The plan does not ask for a fix, so nothing changed.
- `PostCompact` does not concern either type. Claude Code runs no prompt or agent hook on that event, and `handler-types.ts` reports a type mismatch there.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A test of the dispatcher expected the old behavior**

- **Found during:** Task 2
- **Issue:** `test/bridges/hooks/dispatch.test.ts` had the case "keeps a skill's HTTP once slot armed after a successful reply". It is outside the plan's files, and the plan does not name it.
- **Fix:** The case now expects one request and an empty second run, under the title "removes a skill's once HTTP hook after a successful reply".
- **Commit:** `4edc9d45`. The case was red at `9c403724`, because the command of Task 1 and the commit hook do not run that file.

**2. [Rule 3 - Blocking] The new skill scenario needed one more table**

- **Issue:** The cucumber world fails a scenario that compares no part of the last model turn. The scenario with only the request table passed its steps and then failed in the `After` hook.
- **Fix:** The scenario also states the messages of the third model call, which show that both Bash commands ran.

**3. The "Not verified" list of the guide lost `http`**

- `docs/hooks-compatibility.md` repeats the first item of the research page. It now leaves out `http` and keeps `mcp_tool`, because a later plan documents that type.

### Points for the reviewer

- The prohibition says that the notice never shows the credentials, the query or the fragment of a hook's address. The address and every failure are redacted, and a unit case proves it. A server that writes such an address into its own reply still shows it, because the body appears as written. Claude Code does the same, and so does every other notice about a reply here.
- A `PostCompact` reply with more than 10,000 characters of `additionalContext` is now saved to a file, as for a command hook, although nothing reads it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-14-06, T-14-07 and T-14-08 have unit cases, and `dispatch-exec.test.ts` did not change.

## Self-Check: PASSED

- The two created files exist, and the three commits are ancestors of HEAD.
- `endedResult` and `withOnceSuccess` have one definition under `extensions/`, in `ended-result.ts`.
- `http-exec.ts` does not name `onFailureBlock`.
- All 62 citations of `features/skill/hooks.feature` by line in `docs/` still point at a scenario, and the change to that file only appends.
