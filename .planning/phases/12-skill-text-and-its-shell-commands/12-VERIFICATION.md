---
phase: 12-skill-text-and-its-shell-commands
verified: 2027-01-01T22:05:28Z
status: gaps_found
requirements-completed: []
---

# Partial verification on Marbles

The independent changes passed checks. Phase 12 remains open and is on hold for integration.

## Evidence

Clean commit fdc5b5fab288cd515f44abdaf1c781a6bcf6c50e on features/gaps16 used Node 24.15.0. The commit hook passed. A focused adapter run passed 306 scenarios and 4,266 steps. The full npm run check exited 0 with 644 direct coverage records. Adapter passed 5,475 scenarios and skipped five with seed 873521. Builtin passed all 399 with seed 354066. The runs used the shared full-cucumber.lock. Local logs are tmp/commit2.log, tmp/focus3.log and tmp/independent-check.log. See 12-01-SUMMARY.md for the separate Node 26 MU-5 failure.

## Open requirements

| Requirement | Evidence and next check |
| --- | --- |
| PSKL-03 | Bash ordering, search misses, the disable setting and long results passed. Verify PowerShell mixed streams on a host with pwsh. Resolve BD-14 before extending model starts. |
| PSKL-04 | Directory listings, PDF text and inline image delivery passed for typed invocations. The fork interface is text only. Review the remaining scope before closing. |
| PHEV-07 | Wait for Phase 10 before plans 05 and 06. D-CPL10-02 keeps session variables on hook processes. Check stop, denial and attempted rewrites before any shell launch. |
| PSKL-05 | Hold plan 07 for the effort decision and Phase 10 boundary. Verify restoration and opt-out. |
| PSKL-08 | Hold plans 08 and 09 for decisions on routing, compaction and model starts. D-CPL-03 still defers the Skill tool. |

Recheck the prerequisites on the integration branch and repeat the full gate after implementation. Keep the ready marker absent until review and verification finish.
