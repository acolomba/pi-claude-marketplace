---
phase: 16-output-styles-and-the-main-agent
status: complete
source: [16-01-SUMMARY.md, 16-02-SUMMARY.md, 16-03-SUMMARY.md]
updated: 2026-12-31T17:48:42Z
---

## Current Test

[testing complete]

## Tests

### 1. Select an output style

result: pass
source: automated
evidence: A headless Pi session listed and selected the style and cleared the preference. The feature checks the active description and retained coding instructions.

### 2. Install and disable a forced style

result: pass
source: automated
evidence: Pi reported the forced style at install. Prompt comparisons before and after disabling the plugin showed replacement and restoration.

### 3. Start as a plugin agent

result: pass
source: automated
evidence: The real main-session examples check settings and manifest defaults, model, prompt, allowed tools and child restrictions. The post-review focused run passed 48 adapter scenarios and 16 built-in scenarios. See [security review](16-SECURITY.md) for gateway and legacy records.

### 4. Budget the plugin skill listing

result: pass
source: automated
evidence: Four examples check the description cap, fractional budget, fixed override and preference for a used skill. Marketplace skills ignore individual skillOverrides under D-CPL16-03. Names and paths survive even when they exceed the budget alone. A typed switch to a smaller model removed descriptions and returning restored them.

## Verification evidence

Clean commit `f6252378fa137a59d7162b5167cf1075020e4d72` on features/gaps10, Node v26.15.1.

- Serialized `TEST_CONCURRENCY=8 npm run check` exited 0. It ran check:merge including static checks, parity, unit and integration tests, and 595 direct coverage records. Adapter seed 57135 passed 4,571 scenarios and 62,439 steps. Built-in seed 867353 passed 362 scenarios and 5,183 steps.
- The initial run failed when a background agent was still processing a request. The named D-CPL-08 integration test passed alone and on the full retry without edits.
- The focused profiles passed 243 adapter scenarios and 16 built-in scenarios. The strict startup mocks reject registration or lookup of an agent flag. Pi 1.11.0 help with the extension loaded lost only its extension flag section. The built-in `--agent-dir` remained.

## Summary

total: 4
passed: 4
issues: 0
pending: 0
skipped: 0

## Gaps

No manual acceptance claimed. The maintainer reviewed startup defaults. Prompt behavior and budget assumptions await review.
