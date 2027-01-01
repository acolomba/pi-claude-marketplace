---
phase: 16-output-styles-and-the-main-agent
status: complete
source: [16-01-SUMMARY.md, 16-02-SUMMARY.md, 16-03-SUMMARY.md]
updated: 2027-01-01T12:19:01Z
---

## Current Test

[testing complete]

## Tests

### 1. Keep plugin agents as subagents

result: pass
source: automated
evidence: Both examples in features/agent/main-session.feature failed against 1ac51a5b4 because the agent changed the model. After removal the original model, coding role, write tool and subagent tool remained. The invocation scenarios also ran plugin agents as children.

### 2. Use native Pi skill listings

result: pass
source: automated
evidence: Pi lists complete descriptions in the menu and actual model request despite Claude Code budgets and overrides in `features/skill/listing.feature`. Staging tests retain more than 1,536 characters including when_to_use. There is no per-turn listing handler.

## Verification evidence

The clean tree at `6784651f8b5a2d8cd5af16edbb7ede26ca3d84d4` passed serialized `TEST_CONCURRENCY=8 npm run check` on Node v26.15.1 (exit 0, `tmp/meta-full.log`). Static checks, parity, unit and integration tests passed. Direct coverage produced 586 records. The adapter profile passed 4,564 scenarios and 62,343 steps (seed 116625). The built-in MCP profile passed 362 scenarios and 5,183 steps (seed 874655).

The one-character budget scenario failed before removal (`tmp/native-red.log`). Both descriptions reached Pi afterward. All 194 focused unit tests and 50 listing and frontmatter scenarios passed. Adapter seed 630869 exposed separate background notices in the workflow test. Its script now arms a fourth reply only when the notices arrive separately. The focused scenario and full suite passed with both notice checks and strict script accounting.

## Summary

total: 2
passed: 2
issues: 0
pending: 0
skipped: 0

## Gaps

No manual acceptance claimed. The maintainer reviewed startup defaults. Output styles were deferred to OUTSTYLE-01. The maintainer chose native Pi skill listings. Only decision 5.2 remains pending.
