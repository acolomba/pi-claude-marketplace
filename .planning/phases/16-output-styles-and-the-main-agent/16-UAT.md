---
phase: 16-output-styles-and-the-main-agent
status: complete
source: [16-01-SUMMARY.md, 16-02-SUMMARY.md, 16-03-SUMMARY.md]
updated: 2026-12-31T12:49:50Z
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
evidence: The real main-session examples check settings and manifest defaults, explicit selection, model, prompt, allowed tools and child restrictions. The post-review focused run passed 48 adapter scenarios and 16 built-in scenarios. See [security review](16-SECURITY.md) for gateway and legacy records.

### 4. Budget the plugin skill listing

result: pass
source: automated
evidence: Four examples check the description cap, fractional budget, fixed override and preference for a used skill. Marketplace skills ignore individual skillOverrides under D-CPL16-03. Names and paths survive even when they exceed the budget alone. A typed switch to a smaller model removed descriptions and returning restored them.

## Verification evidence

Clean commit `d64f0af86cd4a3b918240c227f3d71076c0e0b1f` on features/gaps10, Node v26.15.1.

- Serialized `npm run check` exited 0. It ran check:merge including static checks, parity, unit and integration tests, and 595 direct coverage records. Adapter seed 334081 passed 4,572 scenarios and 62,453 steps. Built-in seed 699251 passed 362 scenarios and 5,183 steps.
- Serialized `npm run test:cucumber:profile -- --profile adapter features/hook/agent-tool.feature` exited 0 with 21 scenarios and 320 steps. Earlier runs recorded both hook calls and both notices on only three model requests. The scenario checks both notices and uses three scripted replies. Separate delivery in a future runtime would overflow the script.
- Earlier focused retries passed 242 command examples and all four style examples. These checks supplement the clean run above.

## Summary

total: 4
passed: 4
issues: 0
pending: 0
skipped: 0

## Gaps

No manual acceptance claimed. Startup defaults, prompt behavior and budget assumptions await maintainer review.
