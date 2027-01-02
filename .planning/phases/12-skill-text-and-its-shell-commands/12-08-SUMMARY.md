---
phase: 12-skill-text-and-its-shell-commands
plan: "08"
subsystem: skills
requirements-completed: []
---

# Native skill routing and compaction

The maintainer declined IN-03 under D-CPL12-03 and IN-09 under D-CPL12-04. Pi passes the remaining arguments to the first skill and keeps its summary and recent messages after compaction. The extension leaves these paths unchanged. IN-08 still needs final phase verification.

## Verification

Clean commits 2f644aa9 and b889218a each passed the commit hook, parity check and npm run check:merge with exit code 0 on Marbles. Each combined run produced 645 direct coverage records under Node 24.15.0 with TMPDIR=/var/tmp. Local logs are tmp/routing-commit.log, tmp/routing-merge.log, tmp/native-commit.log and tmp/native-merge.log. Only the parity ledger, generated pages, documentation and plans changed. No runtime changes or additional Cucumber runs.

## Threat Flags

No new execution or storage paths. A later skill name remains an argument. The extension never restores old shell results or attachments on compaction.
