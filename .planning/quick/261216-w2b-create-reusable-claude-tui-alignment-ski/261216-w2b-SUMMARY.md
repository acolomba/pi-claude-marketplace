---
quick: 261216-w2b
status: complete
---

# Repeatable TUI alignment skill and tools

Added `claude-tui-alignment` with review criteria, a study procedure, and an
evidence record. It preserves the accepted Pi differences and the design lessons
from this session. The upstream compatibility skill now points to the maintained
interactive procedure.

Added `scripts/tui-study/` and `npm run tui:study`: real Pi test-bench sessions,
network-isolated Claude fixtures, trusted local candidate adapters, xterm display,
recording/replay, bounded API operations, and owned-process cleanup. Tests run
through `test:unpaired`.

Extracted only generic files into the isolated `features/tui-alignment-tooling`
branch, based on origin/main at 59fdfaca047170570741fefdc2b55276d73438d1.
No prototype, current design fixtures, screenshots, recordings, or planning files
belong to that PR. Final generic files are also retained here.

## Evidence

- Three focused real-PTY/tool tests passed, including HTTP assets, request bounds,
  persistence, failed-start cleanup and session limits.
- Fallow audit passed with zero dead-code, complexity, or duplication findings.
- Skill metadata and relative links passed validation.
- A fresh agent independently used the skill to compare Pi 1.9.1 and Claude
  2.1.348. It found offline onboarding failure, which was fixed and rechecked
  without relaxing isolation. Its bounded report is in the local evidence folder
  `/private/tmp/tui-forward-evidence/REPORT.md`; it explicitly lists untested flows.
- Parent observed real Pi keyboard input and resize in xterm, then loaded and
  inspected a passive Claude recording in the extracted viewer. Replay showed
  no connected process and disabled terminal input.
- Full `npm run check` passed on Node 26.15.0 against the extracted branch
  (build inputs identical to c12d44516; final head f1f560c6e). Adapter: 2,651
  passed / 7 skipped. Built-in: 249 passed. Direct coverage: 408 records.
  Required commit hooks passed on both branches.
- Ready PR: https://github.com/acolomba/pi-claude-marketplace/pull/379.
  Its 16-file diff contains only reusable skills/tools, test registration and
  the changelog. Main remains untouched, and the prototype preview stays open.
- Package version remains unchanged after the version offer for this internal work.

## Threat Flags

The loopback harness launches owned child processes. Host/origin validation,
request/session/output limits, startup-only candidate configuration, and cleanup
constrain that surface. Claude runs only after macOS sandbox probes deny network,
write access outside its fixture, and access to the credential canary. Its real
credential/keychain paths remain denied. Unsupported platforms fail closed.
Candidate Node code is explicitly trusted local code, not an OS sandbox.

## Follow-up: explicit Pi differences inventory

Added the source-linked inventory of all list statuses and glyphs, partial
installation/update consent (`--partial`, not an invented `--force`), unsupported
component kinds, hooks/MCP/options limitations, runtime companions, scopes and
configuration layers, precedence, ownership, dependencies and recovery. Reviewers
must record coverage of each applicable difference. The inventory distinguishes
resolver partial states from per-file warnings and runtime readiness.

This follow-up changes Markdown only. Source links and skill metadata validate,
and Markdown hooks pass. The prior full check remains the evidence for unchanged
executable inputs. The current prototype stays outside PR #379.
