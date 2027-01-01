---
phase: 12
slug: skill-text-and-its-shell-commands
status: partial
nyquist_compliant: false
wave_0_complete: false
---

# Verification map

| Requirement | Owner | Observable result |
| --- | --- | --- |
| PSKL-03 | context-injection, prompt-shell, content-fill | Mixed writes preserve order. Only recognized exit 1 is benign. Long and disabled results follow policy. |
| PSKL-04 | mention-attachments and invocation handlers | Directory names, image blocks and PDF text reach the scripted model. Dynamic references stay inert. |
| PHEV-07 | hook dispatch and content-fill | Denial or rewrite prevents execution. Stop prevents all launches. |
| PSKL-05 | run effort | Restore effort after exit, honor opt-out and leave ordinary Pi prompts alone pending review. |
| PSKL-08 | invocation and session context | Verify six names, repeat behavior and compaction after review. |

Run each changed pair with npm run test:coverage:direct. Lock every focused Cucumber profile run and npm run check on Marbles with the shared full-cucumber.lock. Require clean commits, review and all gates before handoff.

See 12-VERIFICATION.md for the independent checks at fdc5b5fa. Recheck the combined tree after the held plans land.
