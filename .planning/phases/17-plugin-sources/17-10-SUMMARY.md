---
phase: 17-plugin-sources
plan: "10"
subsystem: plugin-sources
tags: [npm, archive, consent]
provides: ["Publish source capabilities and verification evidence"]
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
key-files:
  modified: ["parity/marketplaces.json", "parity/commands.json", "parity/plugin-components.json"]
requirements-completed: [PSRK-01, PSRK-02, PSRK-03]
coverage:
  - id: sources-10-1
    description: "Exercise install, update and removal with package scripts disabled."
    requirement: PSRK-01
    verification:
      - kind: integration
        ref: "features/plugin/npm-source.feature"
        status: pass
    human_judgment: false
  - id: sources-10-2
    description: "Refuse a bad checksum and escaping ZIP member."
    requirement: PSRK-02
    verification:
      - kind: integration
        ref: "features/plugin/archive-source.feature"
        status: pass
    human_judgment: false
  - id: sources-10-3
    description: "Ask before launch and again after a change."
    requirement: PSRK-03
    verification:
      - kind: integration
        ref: "features/plugin/command-source.feature"
        status: pass
    human_judgment: false
completed: 2026-12-30
status: complete
---

# Publish source capabilities and verification evidence

The parity ledger links the three entry types and header fields to executable scenarios. It records the limits on live links, noninteractive consent and trust in saved approvals. The rendered pages come from the same ledger.

## Verification

The parity checker validates the scenario references and decision IDs. The phase verification report records the final checks and their scope.

## Deviations from Plan

The source adapters, their callers and the tests share one implementation commit. The repository checks unused exports and direct coverage together. The combined tree exercises all providers through the production resolver.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.

## Final verification

Verified `79dc78464704d985598c0307af35023a7612fb98` on Node 26.15.1 in the gaps5 worktree. The acquisition, resolver, state and update changes share one implementation commit. The phase used one combined integration gate. The pre-commit hook passed separately.

| Command | Exit | Scope |
|---|---|---|
| `npm run check:parity` | 0 | Rendered pages, source and command rows, decision IDs and scenario references |
| `npm run check:merge` | 0 | Static checks, unpaired tests, integration and direct coverage for every pair. 34 min 31 s, 582 coverage records. |
| `npm run test:cucumber` | 0 | Adapter 4535/4535 scenarios and 61937/61937 steps in 49 min 1.721 s. Builtin 359/359 scenarios and 5144/5144 steps in 6 min 49.527 s. |

The two latter commands constitute the repository’s full check on identical inputs. The early interrupted behavioral run and the static check run during implementation do not count toward these results.
