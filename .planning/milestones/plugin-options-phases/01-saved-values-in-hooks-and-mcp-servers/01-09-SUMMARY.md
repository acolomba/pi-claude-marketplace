---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 09
subsystem: options
tags: [user-config, saved-options, pi-mcp-adapter, held-back-servers, session-events, configure]

requires:
  - "01-05: the command configure and its rows"
  - "01-06: the option variables with the saved values"
  - "01-08: the scope step that holds back and releases the entries"
provides:
  - "createOptionSync({ variables, env, relate }): the step at the start of the extension, at session_start, and at session_shutdown"
  - "syncPluginOptionServers(input, env): the sync of one scope after configure, with a notice for each server of the plugin that is still held back"
  - "unsyncedRow: the configured row at warning severity"
  - "The catalog state configure-saved-unsynced"
affects: [plan 10, plan 11, documentation of plugin options]

actuals:
  tokens: 40507
  tasks: 3
  commits: 3
plan_head_before: 0e15352d59c13a51ce9f828b34f820db7c030638
plan_head_after: c518fe4afc82a6283894d952035da65cc7e5a9d9

tech-stack:
  added: []
  patterns:
    - "Each point sets the variables of a scope first and then syncs its entries, the user scope before the project scope, each under its own lock"
    - "A point with no way to show a notice leaves a commented file to the load"

key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/option-sync.ts
    - test/orchestrators/option-sync.test.ts
    - features/step_definitions/mcp-server/saved-options.steps.ts
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts
    - features/mcp-server/saved-options.feature
    - docs/output-catalog.md
    - docs/json-output.md

key-decisions:
  - "configure syncs only the scopes whose enabled records hold the plugin"
  - "A home path saved with configure holds the server back at once, also for a session in which pi-mcp-adapter did not read its config yet"
  - "The warning row names the reason and asks for a /reload; it does not promise a repair"

patterns-established:
  - "The option variables of a value that must not run yet stay as they are while pi-mcp-adapter holds the enabled entry"

requirements-completed: [OPTST-01, OPTUSE-04, OPTCMD-03, OPTST-05]

coverage:
  - id: D1
    description: "A project plugin's server gets the saved value at a fresh start of pi"
    requirement: "OPTUSE-04"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A project plugin's server gets the saved value at a fresh start of pi (D-PO1-06)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A hand edit reaches a held-back project server after one reload when pi-mcp-adapter loads first"
    requirement: "OPTST-01"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A held-back server of a project plugin runs after a hand edit and one reload when pi-mcp-adapter loads first (D-PO1-06)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A server keeps its old value until the reload when the new one is a home path"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A server keeps the old option value until the reload when the new one is a home path (D-PG10-11, D-PO1-06)"
        status: pass
    human_judgment: false
  - id: D4
    description: "configure releases held-back servers, names the ones that stay held back, and warns when the file cannot be written"
    requirement: "OPTCMD-03"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#Configure releases a held-back server of a project plugin, and it runs after one reload (D-PO1-06)"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#Configure names each server that is still held back (D-PO1-07)"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#Configure keeps the saved value when mcp-adapter.json cannot be written, and warns (D-PO1-07)"
        status: pass
    human_judgment: false
  - id: D5
    description: "An untrusted project sets no variable and its mcp-adapter.json keeps its bytes at each point"
    requirement: "OPTST-05"
    verification:
      - kind: unit
        ref: "test/orchestrators/option-sync.test.ts"
        status: pass
    human_judgment: false

duration: 55min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 09: Option values before pi-mcp-adapter reads them Summary

**The option variables and the held-back entries are now up to date at the start of the extension, at each session start, at each session end but the last, and after `configure`, so one `/reload` is enough for both scopes.**

## Performance

- **Duration:** about 55 min
- **Completed:** 2026-12-26
- **Tasks:** 3 of 3
- **Files changed:** 22

## Accomplishments

- `orchestrators/option-sync.ts` holds the one step. It sets the variables, then syncs the entries of the user scope and of a trusted project with distinct roots. It never throws, never waits for a lock, and uses no network.
- `configure` syncs the entries after its save and after its lock is released. The notices about held-back servers follow its rows. A failure turns the scope's row into a warning, and the values stay saved.
- After a command, a new value that is a home path no longer reaches the process variable of a server that runs. This closes the gap that the summary of plan 08 names.
- The output catalog and the JSON documentation describe the new block and the points. The text about a second `/reload` names only the two cases that are left.

## Task Commits

1. **Task 1: sync at the start, at `session_start`, and at `session_shutdown`**: `9d4aec6`
2. **Task 2: the sync of `configure`**: `fe19317`
3. **Task 3: the catalog**: `c518fe4`

## Verification

| Check | Result |
|-------|--------|
| The six new scenarios, before the code | all failed: empty or new value, entry still disabled, no notice, severity `info` |
| The home path scenario with the "leave the variable" rule switched off | failed: the server answered with the new value |
| `saved-options`, `plugin/configure`, `plugin/options` under adapter | 64 passed |
| `saved-options` under builtin | 9 passed |
| Regression files of the plan under adapter (8 files) | 103 passed |
| Catalog, JSON documentation, notices, grammar tests | 303 passed |
| Direct coverage of each changed source | 100% |
| `npx tsc --noEmit`, `npm run fallow`, `npm run lint`, `npm run format:check` | exit 0 |
| Commit hook (`check:commit`) on the three commits | passed |

`npm run check` and `npm run check:merge` were not run here.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Two test files outside the plan's list**
- **Found during:** Task 3
- **Issue:** `test/architecture/catalog-uat/catalog-parser.test.ts` and `catalog-wire.test.ts` pin the number of catalog states and payloads.
- **Fix:** 390 states became 391, and 408 payloads became 409.
- **Commit:** `c518fe4`

**2. [Rule 1 - Bug] The catalog left `configured` out of its list of rows with reasons**
- **Found during:** Task 3
- **Issue:** The text counted 17 of 20 statuses. The type of the `configured` row already had `reasons`.
- **Fix:** The text now counts 18 of 21 and names `configured`.
- **Commit:** `c518fe4`

### Changed from the text of plan 08

**The home path scenario changes the value with a hand edit and `/claude:plugin marketplace list`, not with `configure`.** Task 1 proved the plan 08 text red and then green. Task 2 then made `configure` write the held-back state in the session. In this scenario pi-mcp-adapter had not read its config before the first tool call, so it met the disabled entry and offered no server. The server did not start with the home path, which is the safe result, but the old value could not be seen any more. The hand edit keeps the apply after a command in the scenario and leaves the entry alone. The scenario still fails without the fix.

## Questionable decisions

1. **After `configure` with an unusable value, a server that pi-mcp-adapter did not start yet is not available until the option is fixed.**
   - What: the entry is held back at once. A server that already runs keeps its old value until the reload (seen in a trial run of the home path scenario with a tool call before `configure`, not committed).
   - Why: D-PO1-06 says that `configure` brings the held-back entries up to date itself.
   - Alternative: `configure` only releases entries, and the next session end holds them back.
   - Cost to change: one option in the scope step, one scenario, two sentences in the catalog.
2. **`configure` syncs only the scopes whose enabled record holds the plugin.**
   - What: a scope with no record, or with a disabled record, is skipped.
   - Why: nothing there can change, and a fault of an unrelated file gives no warning.
   - Alternative: always both scopes, as the plan's sentence says.
   - Cost to change: small, but the row for a fault in a scope without the plugin needs a design.
3. **The cause says "Run /reload to try again."**
   - What: it does not promise a repair.
   - Why: a read-only folder stays read-only after a reload.
   - Alternative: "The next /reload repairs it."
   - Cost to change: one string, one scenario, the catalog.
4. **The cause names `mcp-adapter.json` also when the scope's lock was held.**
   - Why: that is the file that is not up to date. The reason `{lock held}` and the second part of the cause name the lock.
   - Alternative: a sentence for each fault.
   - Cost to change: one function.
5. **`configure` gives no notice for a server that it cannot judge.**
   - What: a record outside its clone root has no readable servers, and an entry with a damaged marker is not reported.
   - Why: the load has no such notice either. The sync still holds back an entry whose text names an unusable option.
   - Alternative: a new notice reason.
   - Cost to change: a wire value and a catalog block.
6. **The shutdown listener comes after the one of the background update.**
   - Why: that listener ends the pass first, so it cannot hold a scope's lock at that moment.
   - Alternative: before it.
   - Cost to change: move two lines.
7. **When this extension loads first, its shutdown step sets the new variables before pi-mcp-adapter stops.**
   - What: old tool names can stay in the adapter's cache until the server connects again. The same is true after `configure`.
   - Alternative: none at this event, because Pi runs the listeners in load order.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The mitigations are in place. T-01-29: the project scope counts only with Pi's trust answer and distinct roots, and a unit test compares the bytes of an untrusted project's file. T-01-30: each failure is one debug line, a held lock is skipped, and nothing uses the network. T-01-31: a fault after the save gives a `configured` row with a warning. T-01-32: the debug lines name the scope and the kind of the fault, never a value.

## Next Phase Readiness

For plan 10 and the documentation plan:

- `withholdUserOptionServersAtStartup` is gone. `createOptionSync(...).atExtensionStart` replaces it, and its tests are in `test/orchestrators/option-sync.test.ts`.
- The OAuth decision and the empty header must run inside `syncWithheldOptionServers`. Then all five points get them: `syncScope` in `orchestrators/reconcile/option-withhold.ts` is the one caller.
- The documents must name the open case: when pi-mcp-adapter loads first, a fresh start of Pi in a trusted project gives the project's servers an empty text until one `/reload`. A server that starts at once can also start one time with the old value in that order.
- A second `/reload` is still needed after a hand edit when `mcp-adapter.json` holds comments, or when another Pi process held the lock.
- `docs/mcp-compatibility.md` (about line 629) lists the commands that show `MCP server left out.` without `configure`. This plan does not own that file.

## Self-Check: PASSED

The created files exist, and the three task commits are ancestors of `HEAD`.
