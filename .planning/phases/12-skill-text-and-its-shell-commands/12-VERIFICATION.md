---
phase: 12-skill-text-and-its-shell-commands
verified: 2027-01-01T23:38:00Z
status: gaps_found
requirements-completed: []
---

# Partial verification on Marbles

The independent changes passed checks. Phase 12 remains open and is on hold for integration.

## Evidence

Clean commit fdc5b5fab288cd515f44abdaf1c781a6bcf6c50e on features/gaps16 used Node 24.15.0. The commit hook passed. A focused adapter run passed 306 scenarios and 4,266 steps. The full npm run check exited 0 with 644 direct coverage records. Adapter passed 5,475 scenarios and skipped five with seed 873521. Builtin passed all 399 with seed 354066. The runs used the shared full-cucumber.lock. Local logs are tmp/commit2.log, tmp/focus3.log and tmp/independent-check.log. See 12-01-SUMMARY.md for the separate Node 26 MU-5 failure.

Clean commit bc2fd73d04b3e575a9c97ec992952403364b6977 passed its commit hook and npm run check:merge on Node 24.15.0 with 645 direct coverage records. The locked adapter run passed 130 scenarios and 1,843 steps with seed 816457 across eight features. It covered model commands, forks, limits, passive skill reads, effort and typed invocations. Both commands exited 0. See tmp/explicit-commit.log, tmp/explicit-merge-host.log and tmp/explicit-host-focus.log. Host runs allowed local test listeners. TMPDIR=/var/tmp kept the outside-repository fixture clear of /tmp/.git. The previous full suite applies only to fdc5b5fa.

## Open requirements

| Requirement | Evidence and next check |
| --- | --- |
| PSKL-03 | Bash ordering, search misses, the disable setting and long results passed. Verify PowerShell mixed streams on a host with pwsh. Explicit tool starts now share shell policy. Retest with hook preflight after Phase 10. |
| PSKL-04 | Directory listings, PDF text and inline image delivery passed for typed invocations. The fork interface is text only. Review the remaining scope before closing. |
| PHEV-07 | Phase 10 is verified at 8f16aac8 on features/gaps15. Wait for it to land here before plans 05 and 06. D-CPL10-02 keeps session variables on hook processes. Check stop, denial and attempted rewrites before any shell launch. |
| PSKL-05 | D-CPL12-02 approved the instruction only. Keyword and opt-out passed. Keep the requirement pending phase verification. |
| PSKL-08 | Explicit tool repeats passed under D-CPL12-01. D-CPL12-03 declines multi-skill routing. D-CPL12-04 declines automatic reinsertion after compaction. Retest the tool path with hook preflight before closing. D-CPL-03 still defers the Skill tool. |

Recheck the prerequisites on the integration branch and repeat the full gate after implementation. Keep the ready marker absent until review and verification finish.
