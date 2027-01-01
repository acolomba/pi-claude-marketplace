---
phase: 13-model-message-and-worktree-hooks
reviewed: 2027-01-01T20:14:09Z
depth: standard
files_reviewed: 38
files_reviewed_list:
  - docs/hooks-compatibility.md
  - docs/parity/README.md
  - docs/parity/hook-events.md
  - docs/parity/hook-input-other-events.md
  - docs/parity/hook-output.md
  - docs/parity/hook-running.md
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/worktree-create.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts
  - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
  - features/hook/worktree-create.feature
  - features/lib/upstream/subagents.ts
  - features/step_definitions/hook/worktree-create.steps.ts
  - parity/hook-events.json
  - parity/hook-input-other-events.json
  - parity/hook-output.json
  - parity/hook-running.json
  - test/architecture/hooks-translators.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/hook-payload.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/payloads/worktree-create.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/bridges/hooks/worktree-create.test.ts
  - test/domain/components/hook-events.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/hook-output.test.ts
  - test/shared/concerns/hooks.test.ts
findings:
  critical: 6
  warning: 3
  info: 0
  total: 9
  necessity: 0
status: issues_found
---

# Phase 13 Code Review Report

**Reviewed:** 2027-01-01T20:14:09Z
**Depth:** standard
**Files Reviewed:** 38
**Status:** issues_found

## Summary

The review covers the direct WorktreeCreate changes staged against `8fd754c7` on `features/gaps17`. The parent supplied the staged file list after phase discovery could not resolve the uncommitted work. Workflow launches, model and display behavior, and the cross-phase skill matrix remain outside this review. I traced the launch handlers and the installed pi-subagents 0.91.0 code. I did not run Cucumber or full checks.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A different extension's tool can invoke WorktreeCreate

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts:28-38`
**Issue:** A tool named `subagent` with an agent and `worktree: true` passes the check regardless of its owner. The bridge can call installed command or HTTP hooks and overwrite that tool's arguments. The policy test at `test/bridges/hooks/event-router.test.ts:9344-9353` uses a Pi double with no tool inventory. It accepts dispatch without proof of ownership.
**Fix:** Use the router's existing `HookToolView.agentTool` check from `extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts:97-102,345` before dispatch. Test a real companion source, a foreign source and unavailable inventory. Leave unrelated calls unchanged.

### CR-02: A machine pin can turn a rejected request into a remote launch

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts:33-38,118-121`
**Issue:** The bridge checks only the call's machine fields. Agent frontmatter and settings can also select a machine. The installed pi-subagents package reads `params.machine ?? agentConfig.machine` in `src/runs/foreground/subagent-executor.js:3883-3888` and `src/runs/background/async-execution.js:1706-1708`. Its `src/runs/shared/herdr-machine.js:432-433` refuses a managed worktree on that machine. Clearing `worktree` removes that refusal. A local hook can create a directory for a child that then runs elsewhere.
**Fix:** Verify effective placement through the companion before replacing creation. Leave pinned or uncertain placement under the companion's control. If no supported API can establish placement, keep that limitation open. Test foreground and background agents with settings and frontmatter pins.

### CR-03: A denied Agent call can still create a worktree

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:2422-2432`
**Issue:** The router starts WorktreeCreate immediately after PreToolUse. The extension registers its late tool limits afterwards at `extensions/pi-claude-marketplace/index.ts:920-929`. The late judge checks Agent restrictions at `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:327-346`. A skill that disallows Agent can still cause an HTTP call or create a hook-owned folder before the launch is denied.
**Fix:** Run creation after the extension's own launch checks have accepted the final request. Keep PreToolUse first so the checks see its rewrites. Test a denied direct launch with a recording hook and require zero hook requests.

### CR-04: Relative path normalization can silently select the project

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts:54-67`
**Issue:** Only absolute paths undergo the lexical check. If a hook returns `missing/..`, `path.resolve` removes the nonexistent component before access and directory checks. The project passes those checks. The child then works in the original project with native isolation turned off. The same normalization can discard a link before the link check.
**Fix:** Check the original relative components before normalization, including parent components and supported platform separators. Preserve ordinary paths such as `./child`. Test a missing component followed by a parent component and require refusal with unchanged arguments.

### CR-05: A generation change before creation can let the native launch proceed

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:2424-2432`
**Issue:** If a generation changes during PreToolUse, its stale result can be `undefined`. The router returns that result directly, so Pi receives no block and the original worktree request can proceed. The generation check in `worktree-create.ts:109-111` covers only changes after dispatch starts.
**Fix:** Track eligibility for the original generation and refuse an affected in-flight worktree request if that generation ends before dispatch. Keep unrelated stale callbacks inert. Add a router test that advances the generation inside PreToolUse and verifies a block without invoking creation.

### CR-06: Two source findings stop the commit gate

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts:23-26,84`, `features/hook/worktree-create.feature:32,72`, `features/step_definitions/hook/worktree-create.steps.ts:43`
**Issue:** The initial `npm run check:commit` failed. Fallow rejects the private `Refusal` type in an exported function signature. The feature checker rejects the unquoted uppercase event name in both steps. Separately, the ESLint worker ran out of memory, so the static gate stopped before the commit suite could verify direct coverage.
**Fix:** Use Pi's `ToolCallEventResult` from `extensions/pi-claude-marketplace/platform/pi-api.ts:81` for the exported result. Quote the event name and bind it to a Cucumber string parameter or use a lowercase description in the definition and both steps. Retry the gate with enough memory for ESLint.

## Warnings

### WR-01: Result hooks include worktree preparation in tool duration

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:2425-2432`
**Issue:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1627,1894-1908` records the tool start before the router awaits WorktreeCreate and validates paths. A five-second hook adds about five seconds to the reported duration of an otherwise immediate call. D-PG6-06 places the mark at the end of the bridge's tool call handler.
**Fix:** Record the final preparation time after creation and before yielding the call, including refusals. Test with a controlled clock and check the reported duration of both a direct call and its batch.

### WR-02: A background hook vetoes a valid synchronous result

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts:50-52,106-116`
**Issue:** The bridge requires a path from every outcome. The command executor returns a no-op as soon as an async or asyncRewake command starts at `extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts:175-194,265-268`. A background observer therefore always defeats a synchronous creator that supplied a valid path. The documented async contract at `docs/hooks-compatibility.md:1506` says it cannot block.
**Fix:** Distinguish background starts from synchronous missing answers. Exclude the former from the path decision while retaining failure handling when a synchronous creator omits its path. Cover a mixed bucket and define the background-only case explicitly.

### WR-03: The compatibility guide contradicts the new event policy

**Severity:** WARNING
**File:** `parity/hook-input-other-events.json:3,772-789`, `docs/hooks-compatibility.md:86,1031,1044`
**Issue:** The ledger introduction still says none of its events run. Two WorktreeCreate fields now appear as shipped. The guide's child lists omit WorktreeCreate even though `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:251` enables it. The guide also promises to display HTTP system messages, while `worktree-create.ts:106-123` discards them.
**Fix:** Correct the ledger description and regenerate the parity pages. Update both child lists and either route HTTP system messages through the existing notification path or document the confirmed event-specific exception.

---

_Reviewed: 2027-01-01T20:14:09Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_

## Follow-up on direct launches

- CR-01 and CR-02. Check the existing tool source proof, then the installed file, runner, agent settings and machine pins. Leave uncertain original placements to the companion. Recheck the selected folder before launch.
- CR-03 and CR-05. The extension now registers the launch check after run limits and agent checks. Refuse stale requests during preflight, lookup and creation. The skill denial scenario checks for zero hook requests.
- CR-04. The [upstream path contract](https://code.claude.com/docs/en/hooks#worktreecreate-output) explicitly collapses relative dot segments before checking the directory. Keep this behavior for relative paths. Absolute dot segments and links below the project remain invalid. A hook can deliberately select the project itself, so the hook owns isolation.
- CR-06. Use the Pi result type and a lowercase step. Retry lint with a larger heap.
- WR-01 and WR-02. Replace the preparation mark after the late check. A background command supplies no path and cannot overturn a synchronous creator. Without a synchronous answer the companion keeps its original request.
- WR-03. Correct the ledger introduction, child policy and HTTP path documentation.

The second review found that the destination could resolve a different plugin with the same name. Compare installed file paths and reject refused agents. Pi passes the same event object to all tool call handlers. A weak set now links the preflight to the last handler, so a reload between them stops the pending launch and an unrelated stale listener stays inert. The HTTP scenario also supplies `continue: false` alongside the path. Worktree creation reads the path independently of that flag.

## Model switch review

A separate review of the session rollback uncovered three cases to verify.

1. Pi delivers the outer model selection to the run settings listener after the nested reversal. A rejected choice could displace the model saved before a skill ran. Check the event against the live model before saving a selection.
2. Command, HTTP and MCP executors represent a timeout differently. A synthetic timeout answer alone missed real command timeouts. Use the shared exit facts before the decision fold. A direct regression failed on the old result and passed after this change. The adapter scenario uses a one-second deadline.
3. Overlapping RPC selections can leave a refused model active when both decisions refuse. Supersede the unsettled selection and keep the last settled model as the restoration target. Exercise both response orders. A second selection can still race Pi inside its own asynchronous credential check.

The follow-up review of 0d1e3880 found the three blockers addressed. The checked-in tests exercise overlapping requests. A separate run also forced both response orders with a promise for each executor. See 13-03-SUMMARY.md.
