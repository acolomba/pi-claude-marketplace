---
phase: 14-agent-fields-and-context
status: complete
source: [14-01-SUMMARY.md, 14-02-SUMMARY.md, 14-03-SUMMARY.md, 14-04-SUMMARY.md, 14-05-SUMMARY.md]
updated: 2026-12-30T22:07:01Z
---

## Current Test

[testing complete]

## Tests

### 1. Stop tools on the final allowed turn

result: pass
source: automated
evidence: The foreground and detached agents and the waiting fork all stopped at two model requests. The fork reported partial work. The retry regression covers a failed attempt before the final turn.

### 2. Choose instructions and Git context per agent

result: pass
source: automated
evidence: The eight prompt examples cover ordinary and omitted instructions, Git branches, changed files and recent commits. Explore and Plan omit the three context sources.

### 3. Load the selected agent's memory

result: pass
source: automated
evidence: Fork scenarios check the user and project note canaries. Applying a plugin with local memory reports the dropped field. The [existing request](../../upstream/pi-subagents-local-agent-memory.md) remains unsent.

### 4. Apply tool grants and denials

result: pass
source: automated
evidence: Frontmatter and MCP scenarios cover empty and unknown lists, PowerShell, full-server restrictions in both profiles, wildcard ordering and a denied gateway call with an allowed control.

### 5. Translate and run the remaining fields

result: pass
source: automated
evidence: Source field and limits scenarios cover long names, carriage returns, numeric effort, the 32-skill limit, mixed preloads and a loopback Messages comparison of compaction and TTL.

## Verification evidence

Node v26.15.1, clean commit d15ad62d769627837c7979cbc04337364b52b9bb on features/gaps4.

- `TEST_CONCURRENCY=8 timeout 2400 npm run check:merge` exited 0, including the static checks, unpaired tests, integration tests and 575 direct coverage records.
- `npm run test:cucumber` exited 0. Adapter seed 783481 passed all 4,536 scenarios and 61,869 steps. Built-in seed 695096 passed all 362 scenarios and 5,183 steps.
- The earlier listing assertion was corrected in d15ad62d7. Earlier full-suite attempts on that commit saw isolated stop-hook, terminal, network-fixture and background timing failures. The affected examples passed alone. The final suite passed unchanged with the other full suites serialized. No timeouts, assertions or hooks were relaxed.

## Summary

total: 5
passed: 5
issues: 0
pending: 0
skipped: 0

## Gaps

None in the five acceptance criteria. Companion limits and maintainer review items remain documented separately.
