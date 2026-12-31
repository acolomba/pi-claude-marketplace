---
phase: 07-pending-and-autoapply
plan: "06"
subsystem: reconcile
tags: [pending, apply, locking, activation]
requires:
  - phase: 07-04
    provides: Browser setting interaction and activation checks
  - phase: 07-05
    provides: Typed command transport and failure coverage
provides:
  - Scope reviews from the same settled plan as Pending
  - Locked checks for changes to destructive operations and their dependents
  - Optional review arguments on the production Pending and Apply handlers
affects: [07-09, 07-11, browser, reconcile]
tech-stack:
  added: []
  patterns: [scope locks, private callbacks, isolated Pi fixtures]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/apply.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
    - features/plugin/apply.feature
    - test/edge/handlers/plugin/apply.test.ts
    - test/edge/handlers/plugin/pending.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/pending.test.ts
    - test/orchestrators/reconcile/read-pass.test.ts
    - test/orchestrators/reconcile/types.test.ts
key-decisions:
  - Keep review identities in memory. An unchanged scope needs no extra prompt.
  - Preserve the cascade and reload request for committed steps when a later step needs review.
requirements-completed: [PBS-01, PBS-02]
actuals:
  tokens: 288394
  tasks: 3
  commits: 3
  plan_head_before: 5b593a45b7107385f12aaf82a6079d22bdca1210
  plan_head_after: 011963e9cc0368dbba8c33afbe41a34362080dff
coverage:
  - id: D1
    description: Pending captures the affected installations, layer and marketplace cascade from the settled plan.
    requirement: PBS-01
    verification:
      - kind: unit
        ref: test/orchestrators/reconcile/pending.test.ts and read-pass.test.ts, reviewScope
        status: pass
    human_judgment: false
  - id: D2
    description: A larger destructive plan stops for review and retains prior results.
    requirement: PBS-02
    verification:
      - kind: unit
        ref: test/orchestrators/reconcile/apply.test.ts, applyReconcile
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/read-pass.test.ts, openScopePass
        status: pass
    human_judgment: false
  - id: D3
    description: Browser and typed calls use the same handlers. Ordinary Apply still reconciles both scopes.
    requirement: PBS-02
    verification:
      - kind: integration
        ref: features/plugin/apply.feature, Apply keeps a matching installation and reconciles the declared changes
        status: pass
      - kind: unit
        ref: test/edge/handlers/plugin/apply.test.ts and pending.test.ts
        status: pass
    human_judgment: false
duration: 29min
completed: 2026-12-29
status: complete
---

# Phase 7 Plan 6: Guarded Pending Apply Summary

Pending records the destructive operations in each scope. Apply checks them under the scope lock before running the MCP step. Another affected installation or dependent sends the caller back to review.

## Accomplishments

- `9834940c1` captures scope, action, source, installation, layer and affected members. Held nonchanges grant no authority. Typed Pending keeps its public report.
- `921a02b44` checks the scope again before any work and after installs replan toggles. It checks the final dependency disables and passes the approved marketplace cascade to the child lock. A later refusal keeps earlier outcomes and the reload hint.
- `011963e9c` adds optional fifth arguments to the registered handlers. Pending takes `(scope, review) => void`. Apply takes `{ scopes, onReviewNeeded }`. The browser can compare new private `targets` against the reviewed set and use `layers` for the disabling declaration. It must keep those identities out of messages and history.

## Verification

Node v26.15.1 ran with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=4`. Every task passed the commit hooks. The combined wave and full phase gates belong to the orchestrator.

| Revision | Command and scope | Result |
| --- | --- | --- |
| `9834940c1` | `npm run test:coverage:direct -- test/orchestrators/reconcile/pending.test.ts` and `npm run test:cucumber:profile -- --profile adapter --name Pending features/plugin/pending.feature` | Exit 0 twice, 18 scenarios and 224 steps per run |
| `921a02b44` | `npm run test:coverage:direct -- <pair>` on read-pass and apply under test/orchestrators/reconcile | Exit 0, including the locked read, the 246 Apply cases and reset rebuild |
| `011963e9c` | Same direct command on test/edge/handlers/plugin/apply.test.ts and pending.test.ts, then adapter with `--name "^Apply keeps a matching"` on features/plugin/apply.feature | Exit 0, one scenario and 19 steps |
| `011963e9c` | `npm run test:cucumber:profile -- --profile adapter features/plugin/{apply,pending,missing-config,reconcile,autoapply,configuration}.feature` | Exit 0, 181 scenarios and 2,545 steps |
| `011963e9c` | `npm run test:cucumber:profile -- --profile builtin features/plugin/apply.feature` | Exit 0, five scenarios and 70 steps |

The recorded token estimate uses the changed files, diff and captured test output. All six changed pairs met 100% direct line, function and branch coverage in the hooks. The ignored worktree directory `.gsd/tdd-evidence/07-06/` holds task1 through task3 TAP and JSON reports, race.tap, wrong-status.log, final.diff, adapter.log and builtin.log. The worktree is temporary. The results here are the durable record.

### Production evidence

Spike 029 at `a0b0e3cbf` has no typed command parser, scope locks, file stores or Pi transports. These cases need production. Plan 07-09 connects the visible controls and 07-11 covers the external race.

| Path and case | Example and proof |
| --- | --- |
| features/plugin/apply.feature, Apply keeps a matching installation and reconciles the declared changes | Both scopes have demo@fixtures. User declares it disabled. The only output row is the User disable. The Project files stay byte-identical and the next Apply reports no work. With installed as the wrong expectation, the plugin result table failed on disabled. |
| test/orchestrators/reconcile/pending.test.ts, Pending binds the reviewed disable and uninstall | The Project preview contains both targets, the Base source of the disable and unchanged state bytes. A held move has no targets. |
| test/orchestrators/reconcile/read-pass.test.ts, reviewScope and openScopePass | The projection distinguishes another source, a replacement, a layer change and a dependency hold. A marketplace member and a surviving dependent have distinct identities. An unreviewed removal skips MCP and releases the lock. |
| test/orchestrators/reconcile/apply.test.ts, applyReconcile | Swap disables at the same count, add an uninstall, lose Base, corrupt Local or hold the lock. The scope stays unchanged and the MCP step never runs. A late marketplace member blocks child removal. A new disable after an install preserves that install. A new dependency hold stops at final judgment. Project commits before a User expansion. The Project row and reload hint survive. |
| test/edge/handlers/plugin/pending.test.ts and apply.test.ts | A restricted read returns only User. Check print text and JSON and RPC payloads, no network calls and unchanged file listings. Strict Apply calls include the registered hooks, cache and run. |

### Negative controls

All three focused TAP runs exited 1 before implementation and passed `gsd_run check tdd-red-evidence`. The first missed the Project callback. The second reached MCP twice for the two refused reads. The third returned no User review under the restricted view. The unguarded swap also changed the recorded state bytes. Each corresponding corrected test passed.

## Deviations from Plan

The shared projection lives in read-pass.ts, which Pending already imports. This keeps the module dependency one-way. The worktree had no CodeGraph index, so caller searches traced the operations. Tests and implementations share each commit because the hooks require passing owner tests. The first hook caught a complexity limit in Pending. Optional callback invocation keeps typed calls free of review work. A marketplace refusal uses Pi's marketplace-specific failure heading. The handler hook also found two private return types. Inlining both signatures passed Fallow. The final scenario selections ran again on that exact diff.

## Remaining boundary

Each scope and each child operation still owns its own lock. An external writer can change files after the read lock releases. The marketplace child checks its cascade under its own lock. The other child operations retain their existing checks. There is no cross-scope transaction or rollback of earlier committed work. No unresolved difference from the specified typed behavior was observed.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 13 changed files and the summary exist. The three task commits are ancestors of the tested revision. The final diff matches the captured inputs. The coverage classifier accepted all three deliverables without errors.
