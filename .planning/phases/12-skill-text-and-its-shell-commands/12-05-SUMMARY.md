---
phase: 12-skill-text-and-its-shell-commands
plan: "05"
subsystem: skills
requirements-completed: [PSKL-03]
---

# Shell checks before launch

Merge 8e5d261c brought in Phase 10. Commit f14c3598 passes invocation identity, trust, cancellation and hook context through skill and command rendering. A disabled shell skips hooks. The extension gathers all decisions before launching allowed commands. A stop prevents every launch. Phase 10 owns the hook environment under D-CPL10-02. Embedded commands retain the filtered shell environment.

PowerShell now shares an output descriptor across stdout and stderr. A probe on Marbles with PowerShell 7.7.1 covered mixed writes, quoting, status, timeout and cancellation. The native Windows host remains untested.

## Verification

Both the commit hook and the combined check at 3fa20384 passed on Node 24.15.0. See 12-VERIFICATION.md for behavioral evidence and the final gate.

## Threat Flags

Check cancellation and stale session state after asynchronous decisions. Capture output through a private file descriptor in the owning scope. A failed preflight must never leave a partially launched set of commands.
