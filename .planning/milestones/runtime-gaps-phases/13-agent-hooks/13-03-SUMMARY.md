---
phase: 13-agent-hooks
plan: "03"
subsystem: hooks
tags: [agent, cancellation, pi-subagents, tool-limits]
requires:
  - phase: 13-01
    provides: Foreground check policy and companion evidence
  - phase: "06"
    provides: Child-only entry, launch registry and confirmation marks
provides:
  - Runtime cancellation on session shutdown and bridge replacement
  - Native inspection tool restrictions from the open run
  - Independent launch confirmation and cleanup
affects: [13-09, 13-14, HTYP-06, HTYP-08]
tech-stack:
  added: []
  patterns: [AbortController per session, Phase 6 child launch registry]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
    - test/orchestrators/fork/hook-guard.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/bridges/hooks/runtime.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/index.test.ts
    - test/fork-child.test.ts
key-decisions:
  - "Shutdown aborts checks before the mode read. Only session start or generation replacement supplies a new signal."
  - "A whole Read limit removes read. A Read path predicate affects all four inspection tools. Pass an explicit empty allowlist and exclude all four."
  - "Background loads capture the child marker and receive no guard factory."
requirements-completed: [HTYP-06]
actuals:
  tokens: 8281
  tasks: 3
  commits: 3
plan_head_before: 5d978462dcd276bca3242540de0d29292f637fe0
plan_head_after: 4844cc81286d051ff20cc6e5f0609abe4737f6cc
duration: 30min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 03: Foreground child permissions and cancellation Summary

The hook runtime invalidates checks when a session ends. Each foreground guard applies the open run's limits before a child starts and reads only its own confirmation. A replacement launch survives the previous guard's release.

## Task commits

1. `707a07ee` added a runtime signal, captured background status and optional guard factory. The registered shutdown callback aborts before mode checks, reload handling or child draining. Stale callbacks cannot renew or cancel the successor.
2. `f0f19e00` bound the run record to `createAgentGuard`. The guard checks the shipped child entry, compiles a fresh rule snapshot, excludes affected inspection tools and adds whole Agent and Workflow refusals. Malformed limits, unreadable registries and duplicate names refuse registration.
3. `4844cc81` exercised the public extension factory, a staged skill that adds Read after startup and the real child entry with isolated slots. The wrong agent tag leaves both launches unconfirmed. The right one confirms only its own launch. Child calls to Read, Agent and Workflow received their corresponding denials.

## Consumer contract

Read `runtime.agentCheckSignal` at the start of a check and skip `runtime.backgroundChild`. Call `runtime.acquireAgentGuard?.(name, ctx)` with a fresh name. An absent return refuses the launch. Pass `tools`, `excludeTools` and `subagentOnlyExtensions` exactly as returned. Do not omit an empty tool list. The cached planner treats it as an explicit selection and adds the structured result tool in structured mode. Disable skill inheritance, extra reads, supervisor contact and nested delegation when constructing the agent in 13-09.

Check `current()` for continued ownership and matching live rules. Check `loaded()` separately at first work and completion. Call `release()` on every exit. The guard prepares permissions only. Delegation, cancellation of the peer request and rejection of a late or unconfirmed result belong to 13-09. The installed planner and suppressed entry scenarios belong to 13-14.

## Verification

Node v26.15.1 used isolated Pi and Claude directories and local fixtures. No packages were installed, no provider ran and no external request was sent. Each command below exited zero on the indicated task changes.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/runtime.test.ts test/bridges/hooks/event-router.test.ts` passed 455 tests before and after the tracer commit.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/runtime.test.ts test/orchestrators/fork/hook-guard.test.ts test/index.test.ts test/fork-child.test.ts test/orchestrators/fork/fork-launch.test.ts` passed 222 tests.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/index.test.ts test/fork-child.test.ts test/orchestrators/fork/hook-guard.test.ts test/bridges/hooks/runtime.test.ts test/orchestrators/fork/run-fork.test.ts` passed 305 tests.
- `npm run test:coverage:direct -- <test path>` reached 100% lines, branches and functions for runtime, event router, hook guard, index and fork child individually. `npm run typecheck` passed for every task. `npm run fallow` passed for tasks 2 and 3. `fallow audit --base 5d978462` passed with zero findings.
- Scoped pre-commit fixers and `npm run check:commit` passed on all three commits. The coordinator owns the combined-tree `npm run check` and shared planning records.

## Failure controls

GSD returned `RED_EVIDENCE_OK` for eight TAP records. All controls were removed before the passing runs.

- The original shutdown failed the observation of an aborted signal at the mode read. The original runtime did not expose the injected factory.
- A guard that always refused returned no narrowed list. The original factory failed the composition assertion for the guard and captured child flag.
- Substituting an empty rules reader left the old guard current after the staged skill added Read. Treating registration as confirmation reported two unconfirmed launches as loaded.
- Removing Agent and Workflow from the launch rules let each respective call through. Both tests expected an attributed refusal.

## Deviations from Plan

The first commit attempt exposed an unused type export and a private type in the public signature. The runtime now declares the structural port inline. The guard resolves the child path like the existing fork runner because Fallow treated a direct module URL as an import across the child boundary. The extension factory accepts the runtime constructor as an optional dependency so the test can observe the guard used by the registered skill handler. The default constructor and registration order are unchanged.

## Pending maintainer review

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review. A permitted child can read files outside the working directory. Cancellation invalidates the local check and cannot guarantee immediate termination of a peer.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All nine source and test files and this summary exist. All three task commits are ancestors of HEAD. `git diff --check` passed.
