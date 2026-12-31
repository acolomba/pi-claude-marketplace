---
phase: 06-marketplace-management
plan: "11"
subsystem: ui
tags: [browser, reinstall, prune, cucumber]
requires:
  - phase: 06-marketplace-management
    provides: "Scoped browser commands, Messages and the session model through 06-10."
provides:
  - "Reinstall Retry asks again before deleting data for one or more plugins."
  - "Browser prune refuses additions to the reviewed set under the scope lock."
affects: [plugin-browser, prune, tui-compare]
tech-stack:
  added: []
  patterns:
    - "Carry a reviewed set alongside the command without changing its syntax."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/prune.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
    - features/plugin/tui/bulk.feature
    - features/plugin/tui/prune.feature
    - features/plugin/tui/retry.feature
    - test/edge/browser/browser-session.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/handlers/plugin/prune.test.ts
    - test/orchestrators/plugin/prune.test.ts
key-decisions:
  - "A destructive Retry uses the existing inspection and Keep data form even when one plugin remains."
  - "A partial reinstall can lose targets during confirmation and cannot gain any."
  - "A failed prune retains its own reviewed set and respects a newer preview in the same scope."
requirements-completed: [PBO-05, PBL-07, PBL-09, PBV-02]
actuals:
  tokens: 2216384
  basis: touched
  tasks: 3
  commits: 6
plan_head_before: 45c3009fb2fed989582eff85a9b420a6363d6d32
plan_head_after: 3bc7bd8ad9f7b02c98b27546cc63a1502b1fbd3d
coverage:
  - id: D1
    description: "An unchecked single reinstall asks again and lets the user preserve saved files."
    requirement: PBO-05
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#PBO-05"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Retry asks before reinstalling without Keep data)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Only reviewed, eligible commands run after a partial reinstall."
    requirement: PBL-07
    verification:
      - kind: unit
        ref: "test/edge/browser/retry.test.ts#PBO-05"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/bulk.feature (Retry asks before reinstalling the remaining plugins)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The locked prune rejects a new orphan before backup or removal."
    requirement: PBL-09
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/prune.test.ts#PBL-09"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/prune.feature (Prune refuses a new orphan after a dry run)"
        status: pass
    human_judgment: false
duration: 51min
completed: 2026-12-28
status: complete
---

# Phase 6 Plan 11: Review destructive retries and changed prune targets

Retry reopens Keep data before a reinstall can delete files. A prune that finds a new unused dependency asks for a fresh dry run before it changes anything.

## Accomplishments

- A successful inspection still shows what the offered version leaves out. Failed and late reads cannot submit. Escape preserves saved data. A checked retry and Update keep their previous behavior.
- The bulk review shows the remaining scoped commands. Confirmation checks eligibility in the same configuration. When one plugin remains, the single form keeps the original layer. If no individual plugin reported a result, the form says the retry covers every plugin in the original command.
- The session remembers successful dry runs by scope, including empty previews. The locked check accepts reordered subsets. A successful prune clears the preview in that scope. Typed prune and browser prune without a preview keep their existing behavior.

## Task commits

| Task | Reproduction | Fix |
| --- | --- | --- |
| Single reinstall | `347809930` | `8fce3a284` |
| Partial reinstall | `a330ddcb5` | `4dfa1ab1d` |
| Changed prune | `e76f7d33f` | `3bc7bd8ad` |

## RED and GREEN evidence

The replay used spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The worktree copy of the harness uses the shared fixtures and stops before each Pi-only step. All 280 shared scenarios passed. The three route IDs below are for the 06-20 comparison and proof ledger.

Each row lists the first differing Pi frame. All three live runs exited 1 at `features/step_definitions/plugin/picker.steps.ts:350` before production edits and exited 0 after them. All three unit reproductions returned `RED_EVIDENCE_OK`. Worktree logs under `.gsd/tdd-evidence/06-11/` use the task number N in `pinN.txt`, `redN.txt`, `greenN.txt`, `tapN.txt` and `assessedN.json`. The worktree is temporary, so the inputs and observations are recorded here.

### Y36-confirm · Retry asks before reinstalling without Keep data (1)

In `features/plugin/tui/retry.feature`, install app in User, hold its lock and press `Right Enter Down Down Enter End Enter Escape Right Right Enter`. The pin ends at the lock message. The first Pi-only step is `the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the user scope`. Pi then releases the lock. After `Down Enter`, step 16 showed `❯ ✓ Reinstalled app.  [user]` instead of `‹ Reinstall · app` with `❯ [ ] Keep data` and the deletion warning. The failed-inspection test recorded two invocations before confirmation, expecting one. With the fix, `Space End Enter` preserves the file. All 22 steps passed.

### B10-confirm · Retry asks before reinstalling the remaining plugins (2)

In `features/plugin/tui/bulk.feature`, select Local only with `Right Ctrl+A Down Enter Up Space`. The pin stops before `Home Down Enter` because only Pi runs the partial reinstall against missing sources. The reinstall of app succeeds. Restore kit and lib, then press `Escape Right Right Enter Enter`. Step 22 showed `❯ ✓ Reinstalled 2 plugins.  [project]` instead of `‹ Reinstall plugins` listing kit and lib with `--scope project --local`. The unit test saw one bulk call before consent, expecting zero. After Escape, a second Pi disables kit and the next retry offers only lib. Cancel keeps all three files. Submitting deletes only lib's data. All 36 steps passed.

### P34-changed · Prune refuses a new orphan after a dry run (3)

In `features/plugin/tui/prune.feature`, press `Right Ctrl+A End Enter Down Space End Enter`. The pin ends with old@tools as the only unused dependency. Only Pi runs the competing `/claude:plugin uninstall tool@tools --scope user`. After `Enter End Enter`, step 19 showed `✓ Pruned 2 unused dependencies: fresh@tools, old@tools` instead of `‹ Prune` and `⊘ More dependencies are unused. Run Dry run again. See Messages.` The empty-preview unit test observed an unexpected backup. After the fix, both records and files survive until a second dry run and explicit prune. All 35 steps passed. This replaces `A prune after a dry run removes what is unused then`.

## Verification

Node v26.15.1 ran the tests in isolated Pi homes. The verified code commit is `3bc7bd8ad`. All final checks exited 0.

- `npm run test:cucumber:profile -- --profile adapter --name '^<title>$' features/plugin/tui/<file>.feature` ran each named scenario above. The single Retry tracer also passed a second run.
- `npm run test:cucumber:profile -- --profile adapter --parallel 3 features/plugin/tui/{browse,retry,reinstall,bulk,prune}.feature features/plugin/prune*.feature` passed 113 scenarios and 2,293 steps. These files select no builtin-only or MCP cases.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` with all six changed test files passed 2,354 tests with zero skipped. Each separate `npm run test:coverage:direct -- <paired-test>` reached 100% of lines, functions and branches.
- `npm run check:features`, `npm run test:tui -- .gsd/tdd-evidence/06-11/tuiFinal` (dark and light) and `TEST_CONCURRENCY=6 npm run test:modules` passed. Logs include `features.txt`, `tuiFinal.txt`, `modulesFinal.txt`, `coverageFinal.txt`, `ownerFinal.txt`, `focusedFinal.txt` and `pinAll.txt`.
- All task commits passed the repository hooks. The final prune check passed after grouping the locked outcomes in one switch to satisfy Fallow's complexity limit. The module suite printed the existing TLS warning from `test/platform/http-hook-request.test.ts`. The orchestrator owns the combined merge check.

## Deviations from Plan

- [Rule 2] The session owner and its test also changed so a dry run survives closing and reopening the picker within a Pi session.
- [Rule 3] The existing reload test waited for an automatic destructive retry. Its fixture now checks Keep data and zero calls before explicitly submitting. Its reload assertions remain intact.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Decisions to revisit

- A retry of a failed prune respects both the original and latest previews. To include extra targets, start a fresh prune after reviewing them. This keeps old messages from authorizing a wider deletion.
- Plan 06-20 should replace the stale `onlyInPi` prune title with the three `firstOnlyInPi` boundaries above. The pin cannot model saved-file writes, partial native reinstall or a competing typed uninstall. The shared case names and proof ledger also belong to that plan. No prototype or shared comparison files changed here.

## Self-Check: PASSED

All 15 changed files exist. All six task commits are ancestors of the verified head. The coverage classifier accepted all three deliverables with no errors.
