---
phase: 01-hooks-in-foreground-children
fixed_at: 2026-12-25T01:35:34Z
review_path: .planning/phases/01-hooks-in-foreground-children/01-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 4
skipped: 2
status: partial
---

# Phase 01: Code Review Fix Report

**Fixed at:** 2026-12-25T01:35:34Z
**Source review:** .planning/phases/01-hooks-in-foreground-children/01-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 6
- Fixed: 4 (WR-01 to WR-04)
- Skipped: 2 (IN-01 and IN-02, now stated in the documentation)

The four fixes change logic. Each has a unit test and a scenario that fail without it, and a person has not checked them yet.

## Fixed Issues

### WR-01: A waiting fork that the user detaches has every later tool call refused

**Status:** fixed: requires human verification
**Commit:** cee868ff
**Files modified:** `extensions/pi-claude-marketplace/fork-child.ts`, `extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts`, `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts`, `extensions/pi-claude-marketplace/index.ts`, their tests, `features/skill/fork.feature`, `docs/`
**Applied fix:** The fork's entry keeps the launch that it read at the first run and judges every call with it. Before it reads the launch, it claims the child's session. The entry of ordinary children stands aside in a claimed session, also when the launch is gone, so no hook can run after the last limit check. A fork that never read a launch still refuses every call.

### WR-02: A detached fork gets two end events, StopFailure and later SubagentStop

**Status:** fixed: requires human verification
**Commit:** b84c9913
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts`, `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts`, `extensions/pi-claude-marketplace/bridges/hooks/runtime.ts`, `extensions/pi-claude-marketplace/shared/child-hooks-slot.ts`, their tests, `features/skill/fork.feature`, `docs/hooks-compatibility.md`
**Applied fix:** A child's report says whether it is closed. The main session runs no end event while the report is open, because an attached child is answered only after its session ended.

### WR-03: A child that is stopped during a slow SubagentStart hook still sends model requests

**Status:** fixed: requires human verification
**Commit:** 2ba702db
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts`, `extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts`, `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts`, `extensions/pi-claude-marketplace/bridges/hooks/runtime.ts`, their tests, `features/hook/foreground-children.feature`, `docs/hooks-compatibility.md`
**Applied fix:** The child's `session_shutdown` aborts its start hooks. A command hook gets a SIGTERM and the other types are cancelled. The handler then waits, for one second at most, until the held run has started, because Pi applies the stop there. The review's script counted two requests after a stop and after a time limit. It now counts none in both cases.

### WR-04: One plugin that another Pi removed turns off every guard in the children, with only a debug line

**Status:** fixed: requires human verification
**Commit:** 91a441fe
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts`, `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts`, `extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts`, `extensions/pi-claude-marketplace/bridges/hooks/runtime.ts`, their tests, `features/hook/foreground-children.feature`, `docs/hooks-compatibility.md`, `docs/output-catalog.md`
**Applied fix:** The child records which plugins the installation state that it read lists with hooks. A plugin that this state does not list closes nothing. A failed read still turns the child's hooks off, and the main session shows a notice once for each reason. The notice has severity `info`, as every notice of the hooks bridge.

## Skipped Issues

Commit 56aa824f states both limits in `docs/hooks-compatibility.md`. Each needs a backlog entry.

### IN-01: pi-subagents' own retry runs SubagentStart twice for one call

**File:** `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts`
**Reason:** The child cannot tell a retry within one call from a new load of the same session, so a fix is neither small nor certain.
**Original issue:** After a provider abort that follows a compaction, pi-subagents loads the same session again, and the child runs `SubagentStart` a second time.

### IN-02: The cost of prompt hooks in a child stays out of the main session's totals

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts`
**Reason:** D-RG12-03 records the usage in the session where the hook ran. A move to the main session changes that decision.
**Original issue:** The usage entry goes into the child's session, and neither the main session nor the subagent's result shows the cost.

## Verification

All checks ran in the working tree of the branch `features/runtime-gaps`. No separate fixer worktree was made.

- Direct coverage of every changed test, the type check, fallow, ESLint on the changed files, and the feature gate passed.
- The feature files `fork`, `subagent-child`, `foreground-children`, `agent-tool`, `agent-isolation`, `mcp-tool-sessions` and `tool-failure` passed under the adapter profile and the builtin profile.
- The integration tests of the agent hook guard and of the required child extension passed.
- `npm run check` did not run.

---

_Fixed: 2026-12-25T01:35:34Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
