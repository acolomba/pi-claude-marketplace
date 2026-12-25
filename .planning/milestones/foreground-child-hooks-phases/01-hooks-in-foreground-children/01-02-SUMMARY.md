---
phase: 01-hooks-in-foreground-children
plan: "02"
subsystem: hooks
tags: [hooks, foreground-child, subagents, pi-subagents, globalThis]
requires: []
provides:
  - The entry child-hooks.ts, which hands a child's Pi API to the main session's factory and never throws
  - The slot shared/child-hooks-slot.ts, which one open session holds
  - The adapter platform/required-child-extensions.ts to pi-subagents' registry of required child extensions
  - An integration test that reads that registry with the installed pi-subagents' own functions
affects: [01-03, 01-04, 01-05, 01-06, 01-07, 01-08]
tech-stack:
  added: []
  patterns:
    - "A slot on globalThis under a versioned symbol, taken as a defaulted last parameter and checked at each read"
    - "Any failure of a refresh takes the entry out of the registry and leaves one debug line"
key-files:
  created:
    - extensions/pi-claude-marketplace/child-hooks.ts
    - extensions/pi-claude-marketplace/shared/child-hooks-slot.ts
    - extensions/pi-claude-marketplace/platform/required-child-extensions.ts
    - test/child-hooks.test.ts
    - test/shared/child-hooks-slot.test.ts
    - test/platform/required-child-extensions.test.ts
    - test/integration/required-child-extension-conformance.test.ts
  modified:
    - .fallowrc.json
key-decisions: []
requirements-completed: []
coverage:
  - id: D1
    description: "The entry hands the child's Pi API to the published factory, and no failure of the slot or the factory leaves the entry"
    requirement: FCH-07
    verification:
      - kind: unit
        ref: "test/child-hooks.test.ts#FCH-07: the entry ends quietly when the factory throws"
        status: pass
      - kind: unit
        ref: "test/shared/child-hooks-slot.test.ts#attachChildHooks"
        status: pass
    human_judgment: false
  - id: D2
    description: "No other load replaces or empties the offer of an open session"
    requirement: FCH-05
    verification:
      - kind: unit
        ref: "test/shared/child-hooks-slot.test.ts#FCH-05: an offer changes nothing while the session of another load is open"
        status: pass
      - kind: unit
        ref: "test/shared/child-hooks-slot.test.ts#FCH-05: the shutdown of another load leaves the offer where it is"
        status: pass
    human_judgment: false
  - id: D3
    description: "The installed pi-subagents finds the entry for its session only and plans it after the agent's own extensions"
    requirement: FCH-06
    verification:
      - kind: integration
        ref: "test/integration/required-child-extension-conformance.test.ts#D-FCH-01: pi-subagents loads the entry after the agent's own extension, in that session only"
        status: pass
    human_judgment: false
  - id: D4
    description: "The entry goes away when its file is missing or a ceiling denies extensions, and another host's entries stay"
    requirement: FCH-07
    verification:
      - kind: integration
        ref: "test/integration/required-child-extension-conformance.test.ts#FCH-07: pi-subagents refuses a launch with the entry under a denying ceiling and plans it after a refresh"
        status: pass
      - kind: unit
        ref: "test/platform/required-child-extensions.test.ts"
        status: pass
    human_judgment: false
actuals:
  tokens: 15300
  tasks: 3
  commits: 3
plan_head_before: 8b7a272051e9f5bb284e0a8cd858bdba209bc7ad
plan_head_after: 372f9b88291a9b3a22e5b2f0546ba000b75197fe
duration: 17min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 02: The way into a child Summary

A small entry file, a slot on `globalThis` and an adapter to pi-subagents' registry now form the way from a child to the main session's hooks. Nothing uses them yet, so no user sees a change. A search for `publishChildHooks` and `createRequiredChildExtension` below `extensions/` finds only their definitions.

The requirements FCH-05 to FCH-08 stay open, because later plans of this phase carry them too.

## What was built

- `child-hooks.ts`: returns in a background child, and otherwise waits for `attachChildHooks(pi, "child", slot)`. It imports only the slot and `platform/subagent-child.ts`.
- `shared/child-hooks-slot.ts`: `publishChildHooks`, `withdrawChildHooks`, `attachChildHooks` and `offeredReports`. An offer is refused while the session of another load is open. A load is known by its `attach` function.
- `platform/required-child-extensions.ts`: `refresh`, `registered` and `withdraw`. A refresh checks the session id, the file, the capability ceilings and the registry. Each failure takes the entry out and leaves one debug line.
- `.fallowrc.json`: the entry, zone and rule of `child-hooks.ts`, an `entry` line for the adapter, and `ignoreExports` for the four functions that have no caller yet.

## Task commits

1. The entry and the slot: `9213a04c`
2. The adapter registers the entry: `b4bb78ca`
3. The adapter takes the entry back: `372f9b88`

## Checks

Node v26.15.1, pi-subagents 0.89.2 from the optional peer cache, on the tree of each commit. All passed.

| Command | Scope | Result |
| --- | --- | --- |
| `npm run test:coverage:direct --` | the three source-test pairs | exit 0, 100% |
| `node --test test/integration/required-child-extension-conformance.test.ts` | with the isolated Pi home | 3 tests passed |
| `npm run typecheck`, `npm run fallow` | the repository, once for each task | exit 0 |
| `npx eslint --max-warnings 0` | the changed files | no finding |
| pre-commit hooks, `check:commit` included | each commit | exit 0 |

`npm run check`, the whole integration suite and the cucumber features did not run here. The orchestrator runs them.

The cases of task 3 failed before its code: 20 of 47. For tasks 1 and 2 the first run failed only because the module did not exist, so I also changed one condition of the code at a time and ran the tests. One change first passed: an entry that does not wait for the factory. I made that case stricter. One change passes for a good reason: without the object check of a ceiling, the read throws, and a throw withdraws the entry too.

## Deviations from Plan

1. When a session's id or the real path of the entry changes, `refresh` first takes the former entry out. The plan does not name this case. Without it, an entry could stay in a session that this load no longer serves.
2. A registry whose value cannot be read at all, because its getter throws, leaves two debug lines: one for the refresh and one for the withdrawal. It causes no failure. Every case that the plan names leaves one line.
3. `state.advance-plan` cannot read `STATE.md`, so I wrote the position by hand.

No locked decision changed, and no package was installed.

## For the later plans

- `attachChildHooks` calls the factory also when the session of the offer is closed. The factory decides what a closed session means.
- `publishChildHooks` knows a load by its `attach` function. One load must use one `attach` function for all its offers and its withdrawal.
- `offeredReports()` gives a copy of a report. It answers `false` and `undefined` for an offer that cannot be read.
- `registered()` answers for the session of the last `refresh`.
- An entry with the same id and another path that an earlier load left behind blocks the registration. The shutdown of each load must call `withdraw()`.
- The plan that adds the callers removes the adapter's `entry` line and the whole `ignoreExports` key from `.fallowrc.json`.
- `CONVENTIONS.md`, `STACK.md` and `ARCHITECTURE.md` still name two entry modules and no `ignoreExports` key.

## Pending decisions

None.

## Known Stubs

None. The functions without a caller belong to the interface that this plan fixes for the later plans.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The seven created files exist, and the three commits are ancestors of HEAD.
