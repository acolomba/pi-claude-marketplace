---
phase: 16-output-styles-and-the-main-agent
status: complete
source: [16-01-SUMMARY.md, 16-02-SUMMARY.md, 16-03-SUMMARY.md]
updated: 2027-01-01T02:29:41Z
---

## Current Test

[testing complete]

## Tests

### 1. Keep plugin agents as subagents

result: pass
source: automated
evidence: Both examples in features/agent/main-session.feature failed against 1ac51a5b4 because the agent changed the model. After removal the original model, coding role, write tool and subagent tool remained. The invocation scenarios also ran plugin agents as children.

### 2. Budget the plugin skill listing

result: pass
source: automated
evidence: Four examples check the description cap, fractional budget, fixed override and preference for a used skill. Marketplace skills ignore individual skillOverrides under D-CPL16-03. Names and paths survive even when they exceed the budget alone. A typed switch to a smaller model removed descriptions and returning restored them.

## Verification evidence

The clean tree at `326fe9b9d61f85da9a997e6a5387937659f3938b` passed the serialized `TEST_CONCURRENCY=8 npm run check` on Node v26.15.1 (exit 0, `tmp/defer-full.log`). Static checks, parity, unit and integration tests passed. Direct coverage produced 587 records. The adapter profile passed 4,567 scenarios and 62,386 steps (seed 38292). The built-in MCP profile passed 362 scenarios and 5,183 steps (seed 826313).

Four unsupported-component tests failed before the change. All 496 focused unit tests and all 15 partial-install and help scenarios passed after it. The full run covered the remaining command and lifecycle scenarios. An earlier preflight put temporary files inside the repository, which the sandbox tests reject. The commit hooks and full run passed with the default temporary directory.

## Summary

total: 2
passed: 2
issues: 0
pending: 0
skipped: 0

## Gaps

No manual acceptance claimed. The maintainer reviewed startup defaults. Output styles were deferred to OUTSTYLE-01. Skill listing decisions await review.
