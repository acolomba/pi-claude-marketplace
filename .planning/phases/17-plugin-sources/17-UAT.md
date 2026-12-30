---
status: complete
phase: 17-plugin-sources
source: [17-VERIFICATION.md]
started: 2026-12-30T18:58:41Z
updated: 2026-12-30T21:27:55Z
---

## Current Test

[testing complete]

## Tests

### 1. 17-01 npm-pack
expected: The system npm client packs an isolated scoped release with scripts disabled.
result: pass
source: automated
evidence: test/platform/npm-source.test.ts

### 2. 17-01 bounded-tar
expected: TAR input and extracted members stay inside their byte and directory boundaries.
result: pass
source: automated
evidence: test/platform/package-tar.test.ts

### 3. 17-01 archive-writes
expected: Both readers share exclusive writes and validate links before promotion.
result: pass
source: automated
evidence: test/platform/archive-writer.test.ts

### 4. 17-01 registry-fixture
expected: Registry scenarios resolve and lockfile installs retain their behavior.
result: pass
source: automated
evidence: npm run check:features, features/plugin/package-dependencies.feature

### 5. 17-02 download-archive
expected: HTTPS downloads validate each target, apply header policy and verify the bytes before extraction.
result: pass
source: automated
evidence: test/platform/archive-download.test.ts

### 6. 17-02 extract-zip
expected: The ZIP reader enforces bounds and keeps links inside the selected plugin root.
result: pass
source: automated
evidence: test/platform/archive-zip.test.ts

### 7. 17-02 archive-scenarios
expected: A local HTTPS host records headers and exercises checksum and path refusals.
result: pass
source: automated
evidence: npm run check:features

### 8. 17-03 shell
expected: Bounded producer and header helper processes
result: pass
source: automated
evidence: test/platform/source-command.test.ts

### 9. 17-03 directory
expected: Private copies with checked paths and file limits
result: pass
source: automated
evidence: test/platform/source-directory.test.ts

### 10. 17-03 approval
expected: User-owned approval records bound to the source and target
result: pass
source: automated
evidence: test/persistence/source-approvals.test.ts

### 11. 17-03 confirmation
expected: Exact producer approval reuse and fresh helper consent with redacted URLs
result: pass
source: automated
evidence: test/orchestrators/plugin/source-consent.test.ts

### 12. 17-03 direct-install
expected: A confirmation callback for one terminal install
result: pass
source: automated
evidence: test/edge/register.test.ts

### 13. 17-04 sources-04-1
expected: Validate package selectors at the entry boundary.
result: pass
source: automated
evidence: test/domain/source.test.ts

### 14. 17-04 sources-04-2
expected: Require a prepared archive root for installation.
result: pass
source: automated
evidence: test/domain/plugin-resolver.test.ts

### 15. 17-04 sources-04-3
expected: Bind a command to the approved catalog entry.
result: pass
source: automated
evidence: test/orchestrators/plugin/source-snapshot.test.ts

### 16. 17-05 snapshot-record
expected: Stored markers round-trip and reject malformed keys.
result: pass
source: automated
evidence: test/persistence/state-io.test.ts, test/domain/clone-key.test.ts

### 17. 17-05 snapshot-gc
expected: Targeted and full sweeps protect surviving records and collect abandoned copies.
result: pass
source: automated
evidence: test/orchestrators/plugin/clone-gc.test.ts

### 18. 17-05 snapshot-read
expected: Installed dependencies and stored MCP servers are checked against the scoped owner.
result: pass
source: automated
evidence: test/orchestrators/plugin/dependency-index.test.ts, test/orchestrators/plugin/dependency-declaration-read.test.ts, test/orchestrators/plugin/own-manifest-read.test.ts, test/orchestrators/mcp/recorded-servers.test.ts

### 19. 17-06 sources-06-1
expected: Read the prepared package manifest.
result: pass
source: automated
evidence: test/orchestrators/plugin/install-flow-cascade-context.test.ts

### 20. 17-06 sources-06-2
expected: Save the promoted root with the installed record.
result: pass
source: automated
evidence: test/orchestrators/plugin/install-outcome.test.ts

### 21. 17-06 sources-06-3
expected: Reuse a prepared copy without authorizing a second launch.
result: pass
source: automated
evidence: test/orchestrators/plugin/source-snapshot.test.ts

### 22. 17-07 named-update
expected: Target-specific consent after marketplace refresh
result: pass
source: automated
evidence: test/edge/register.test.ts

### 23. 17-07 candidate
expected: Verified source acquisition during preflight
result: pass
source: automated
evidence: test/orchestrators/plugin/update-preflight.test.ts

### 24. 17-07 revision
expected: Stable comparison across distinct staging directories
result: pass
source: automated
evidence: test/orchestrators/plugin/shared.test.ts

### 25. 17-07 swap
expected: Durable ownership transfer and cleanup
result: pass
source: automated
evidence: test/orchestrators/plugin/update-swap.test.ts

### 26. 17-07 retry
expected: One live copy after repeating an update
result: pass
source: automated
evidence: test/orchestrators/plugin/update-flow.test.ts

### 27. 17-07 recorded-copy
expected: Snapshot reuse requires a matching record and an unredirected directory.
result: pass
source: automated
evidence: test/orchestrators/plugin/recorded-snapshot.test.ts

### 28. 17-08 cold-metadata
expected: Supported entries show catalog metadata without contacting the source.
result: pass
source: automated
evidence: features/plugin/source-metadata.feature

### 29. 17-08 owned-metadata
expected: Installed details require a verified owner, and a missing copy or a sibling cannot supply those details.
result: pass
source: automated
evidence: test/orchestrators/plugin/info.test.ts, test/orchestrators/plugin/list-installed-row.test.ts

### 30. 17-08 dependency-consent
expected: A copied manifest supplies dependencies and a shell dependency waits for an explicit install.
result: pass
source: automated
evidence: features/plugin/install-dependencies.feature

### 31. 17-09 sources-09-1
expected: Exercise install, update and removal with package scripts disabled.
result: pass
source: automated
evidence: features/plugin/npm-source.feature

### 32. 17-09 sources-09-2
expected: Refuse a bad checksum and escaping ZIP member.
result: pass
source: automated
evidence: features/plugin/archive-source.feature

### 33. 17-09 sources-09-3
expected: Ask before launch and again after a change.
result: pass
source: automated
evidence: features/plugin/command-source.feature

### 34. 17-10 sources-10-1
expected: Exercise install, update and removal with package scripts disabled.
result: pass
source: automated
evidence: features/plugin/npm-source.feature

### 35. 17-10 sources-10-2
expected: Refuse a bad checksum and escaping ZIP member.
result: pass
source: automated
evidence: features/plugin/archive-source.feature

### 36. 17-10 sources-10-3
expected: Ask before launch and again after a change.
result: pass
source: automated
evidence: features/plugin/command-source.feature

## Summary

total: 36
passed: 36
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

None.
