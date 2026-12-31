---
phase: 07-pending-and-autoapply
plan: "11"
status: complete
subsystem: browser
tags: [pending, apply, retry, reload, pi-tui]
requires:
  - phase: 07-06
    provides: Reviewed targets and locked checks
  - phase: 07-09
    provides: Scoped Pending and Apply controls
provides:
  - Read-only scoped diagnostics and scrolling
  - Scoped Apply failures with rollback details
  - Retry through a fresh review of unfinished scopes
affects: [07-12, browser]
tech-stack:
  added: []
  patterns: [scoped reviews, session history, isolated Pi terminals]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/plugin/tui/pending.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-scenarios.mjs
    - test/edge/browser/browser-session.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
key-decisions:
  - Count Apply as a row and prevent activation while it is outside the viewport.
  - A new Apply supersedes older retries in only the scopes it covers.
  - Retry reads the current report twice, on message entry and at selection. It opens Pending without writing.
requirements-completed: [PBS-01, PBS-02]
duration: "35 min"
completed: 2026-12-30
actuals:
  tokens: 384834
  tasks: 3
  commits: 4
  plan_head_before: 6ecb89857b4346236cbe402184ffed28e8496085
  plan_head_after: 70665534e5206f68454be9e22b1d76f3c0a0bab8
coverage:
  - id: D1
    description: Pending scrolls without selection and preserves diagnostics alongside work.
    requirement: PBS-01
    verification:
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/tui/pending.feature PN9-PN12
        status: pass
    human_judgment: false
  - id: D2
    description: Apply protects the reviewed targets and preserves actual outcomes on partial failure.
    requirement: PBS-02
    verification:
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/tui/pending.feature PN13-PN16
        status: pass
    human_judgment: false
  - id: D3
    description: Retry rechecks unfinished scopes and closing or reloading retains a truthful outcome.
    requirement: PBS-02
    verification:
      - kind: unit
        ref: test/edge/browser/browser-session.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/tui/pending.feature PN17-PN19
        status: pass
    human_judgment: false
---

# Phase 7 Plan 11 Summary

**Pending keeps the whole plan accessible. Apply preserves completed changes across failures and Retry opens a fresh scoped review.**

## Accomplishments

- Pending formats only visible rows, shows blocked work and diagnostics, and keeps hidden controls inert.
- Apply identifies the failed scope and rollback phases. A later failure preserves earlier successes and the reload notice.
- Retry offers only unfinished scopes that still need Apply. The user must confirm the current plan before any write.

## Task commits

1. `a6e9d1c86` and `604c08796` added the first failing examples and fixed scrolling.
2. `0acedbfa6` added the remaining examples and retained scoped errors.
3. `70665534e` routed Retry through Pending and restricted history to unfinished scopes.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=4`. Production started at `6ecb89857b4346236cbe402184ffed28e8496085` and ended at `70665534e5206f68454be9e22b1d76f3c0a0bab8`. Local output is under `.gsd/tdd-evidence/07-11/`. The successful commands below exited 0. The negative controls and setup failures are recorded separately.

- Before Pi, `node scripts/tui-scenarios.mjs '^Pending scrolls|^Pending reload|^Apply (stops for|preserves a completed|Retry)|^Closing during Apply'` passed all 12 new shared scenarios or prefixes on spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` (`pin5.log`). The first two shared examples also passed before their initial Pi run (`pin3.log`). The final `node scripts/tui-scenarios.mjs '^Pending|^Apply |^Closing during Apply'` passed all 18 shared cases (`pin-final.log`).
- `npm run test:cucumber:profile -- --profile adapter --name <pattern> features/plugin/tui/pending.feature` passed 11 scenarios and 182 steps for `^Pending (scrolls|explains|keeps diagnostics|includes marketplace)`, including the repeated tracer gate (`tracer2.log`, `gate-final.log`). The pattern `^Apply (stops for|preserves a completed|keeps a matching|changes no activation)` passed 9 scenarios and 174 steps (`verify2.log`). The pattern `^Apply Retry|^Closing during Apply|^Pending reload` passed 6 scenarios and 150 steps (`verify3.log`).
- `npm run test:coverage:direct -- test/edge/browser/browser-session.test.ts` and `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts test/edge/handlers/plugin/browse.test.ts` passed the 100% direct gate (`verify3.log`, `cov3b.log`). The final commit ran the owner pairs through the hook.
- `npm run test:cucumber:profile -- --profile <profile> features/plugin/{pending,apply,missing-config}.feature features/plugin/tui/{pending,retry,operations,reload-now}.feature` passed adapter seed 311159 with 184 scenarios and 3445 steps and builtin seed 591225 with 6 scenarios and 91 steps (`reg3.log`). The builtin MCP case also passed separately (`builtin.log`).
- The navigation executor verified the empty Pending colors before and after Apply against the pin (`/var/tmp/pbt/pi-tui-compare-com5uq`, `/var/tmp/pbt/pi-tui-compare-ZiQPmh`). Both differences were in the leading spaces. No comparison normalization was added.

## TDD Gate Compliance

Each target failed in isolation with exit 1 before its fix. The GSD check accepted `task1.json`, `task2.json` and `task3.json` as RED_EVIDENCE_OK. The matching TAP runs exposed a pinned Apply row in the scrolled plan, missing scope and rollback detail, and a superseded retry that still included Project. All passed after the fixes.

The first Pi failure was PN9 across pages, step 10. The terminal showed 1-11 of 25 and the pin showed 1-12 of 26 (`pi1.log`). PN14 step 14 replaced the real lock error with a generic plan change. PN17 steps 17 and 18 showed Dismiss without Retry (`pi-red2.log`). The first PN10 and PN11 fixtures confused invalid manifest with unparseable state, omitted a sibling store, or missed the successful operation's catalog refresh warning. The corrected scenarios assert the observed reasons and the failed refresh. The first PN18 attempt used an incomplete row string. The final assertion checks the full refusal. The initial PN19 MCP example entered Pi's separate Project trust dialog. The User fixture exercises registration without answering that dialog. No unresolved shared divergence remains.

## Scenario evidence

All examples live in `features/plugin/tui/pending.feature`. The numbers count steps from one, including setup. The last column identifies the fault each assertion detects for the subsequent evidence audit. Pin coverage ends before the first Pi-specific action. Rows without a pin prefix need production persistence, diagnostics or dependency resolution throughout.

| Case | Scenario | Route and proof | Steps and fault |
| --- | --- | --- | --- |
| PN9 | Pending scrolls a complete inert plan on one page | Pin exercises keys, wheel and click. Pi checks both stores and the git host. | 13-15. Making a local row actionable changes the visible plan or saved files. |
| PN9 | Pending scrolls a complete inert plan across pages | Pin scrolls a 60x20 terminal, drags and resizes. Pi checks persisted state. | 10, 12, 14, 16, 18, 20, 23, 25-27. Omitting Apply from the 26 rows yields a wrong range. |
| PN10 | Pending explains a blocked plan without Apply for a held move | Pi computes the held move from the installed version. | 9, 11-12. Offering a destructive change on a hold alters the report or stored state. |
| PN10 | Pending explains a blocked plan without Apply for a missing base file | Pi loads the missing Base file. | 9, 11-12. Treating absence as an empty declaration offers removal. |
| PN10 | Pending explains a blocked plan without Apply for an invalid layer | Pi parses the invalid layer. | 9, 12-13. An empty plan hides the parse diagnostic. |
| PN10 | Pending explains a blocked plan without Apply for an unreadable record | Pi reads a record made unreadable after the picker starts. | 9, 12-13. A fresh-install plan hides the read failure. |
| PN10 | Pending explains a blocked plan without Apply for a retained workflow | Pi loads a retained workflow. | 5, 7-8. Dropping the advisory produces a false empty report. |
| PN11 | Pending keeps diagnostics beside actionable work in Project | Pi rejects a malformed User file. | 11, 13-14, 16. Losing the diagnostic or writing User while disabling Project fails. |
| PN11 | Pending keeps diagnostics beside actionable work in User | Pi rejects a malformed Project file. | 11, 13-14, 16. Losing the diagnostic or writing Project while disabling User fails. |
| PN12 | Pending includes marketplace changes without plugin rows for an addition | Pi reconciles an unregistered directory marketplace. | 6-8. Dropping the addition or registering on preview fails. |
| PN12 | Pending includes marketplace changes without plugin rows for a removal | Pi reconciles an installed marketplace with no plugins. | 7-9. Dropping the removal or removing on preview fails. |
| PN13 | Apply stops for a changed destructive plan after an extra disable | Pin shows the original plan. Pi adds a disable. | 12-13, 15. Accepting growth writes before a new review. |
| PN13 | Apply stops for a changed destructive plan after a swapped target | Pin shows the original plan. Pi exchanges equal-sized targets. | 12-13, 15. Comparing counts alone disables the wrong plugin. |
| PN13 | Apply stops for a changed destructive plan in another scope | Pin shows the original plan. Pi adds work in User. | 14-16. Expanding the original Project scope touches User. |
| PN14 | Apply preserves a completed scope after a failure | Pin shows both changes. Pi locks User. | 14-16, 19. Losing a successful Project change, the lock reason or reload notice fails. |
| PN15 | Apply keeps a matching version and converges an eligible move | Pi changes the offered version and reads typed pending. | 12-14, 16. Reinstalling the matching skill or skipping the eligible version move fails. |
| PN16 | Apply changes no activation for a marketplace alone | Pi adds and removes the local marketplace. | 7-8, 11-12. A false reload notice or an unchanged record fails. |
| PN13 | Apply stops for a changed destructive plan with a new marketplace holder | Pi creates a new marketplace holder after review. | 20-21. Removing a newly held marketplace changes saved state. |
| PN13 | Apply stops for a changed destructive plan with a new dependent | Pi installs a dependent after review. | 18-19. Including an unreviewed dependent changes saved state. |
| PN15 | Apply keeps a matching plugin and installs a required option without opening Configure | Pi installs a plugin with a missing required option. | 11, 13-14. Opening Configure or dropping the requires config reason fails. |
| PN18 | Closing during Apply keeps one result | Pin shows the plan. Pi delays the read, repeats input, closes and reopens. | 10, 15, 17, 21-23. Duplicating work or losing the one result fails. |
| PN19 | Pending reload activates the changes once for a new plugin | Pin reaches the reload prompt. Pi reloads the User plugin with MCP under both profiles. | 11, 13-15, 18. Inactive skill or MCP server or a stale reload notice fails. |
| PN19 | Pending reload activates the changes once after a busy session | Pin reaches the reload prompt. Pi runs a tool and refuses the first reload. | 13-14, 18, 22. Clearing reload on refusal or retaining it after success fails. |
| PN17 | Apply Retry returns to the unfinished scope for review after a failure | Pin shows both changes. Pi locks User and releases it. | 17, 19-20, 22-24. Replaying Project or dispatching User before review fails. |
| PN17 | Apply Retry returns to the unfinished scope for review with newly destructive work | Pin shows both changes. Pi replaces the failed disable with an uninstall. | 18, 20-21, 23-25. Immediate removal or replaying the old disable fails. |
| PN17 | Apply Retry returns to the unfinished scope for review when the work is already done | Pin shows both changes. Pi settles the failed scope independently. | 18-20. Offering Retry after convergence fails. |

## Deviations from Plan

The worktree has no CodeGraph index. Caller searches used the checked-out sources. The shared examples ran before their corresponding production changes. Test and implementation pairs that must compile together share a commit. The scoped completion calculation belongs in the handler adapter, which receives the structured outcomes. History stores only scope names and safe presentation text. The estimate uses characters divided by four over the diff, changed files and saved logs.

The first Retry commit hook caught an earlier assertion rewritten during formatting and a changed label in an unrelated test. Restoring that label and keeping the corrected assertion fixed both. The dismissed message now checks for no remaining Retry, while a failed read checks for the error.

The subsequent evidence audit owns deliberate fault injection and final case bindings. The orchestrator owns combined checks, state and roadmap updates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All nine changed files and this summary exist. All four work commits are ancestors of HEAD. The coverage classifier accepted all three deliverables with no errors.
