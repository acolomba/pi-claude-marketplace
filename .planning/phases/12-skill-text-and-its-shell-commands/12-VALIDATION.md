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
| PSKL-05 | run effort | Request deeper reasoning in plugin bodies only. Honor opt-out without altering Pi effort (D-CPL12-02). |
| PSKL-08 | invocation and session context | Preserve single-skill invocation under D-CPL12-03. Check repeat behavior and preserve native compaction under D-CPL12-04. |

Run each changed pair with npm run test:coverage:direct. Lock every focused Cucumber profile run and npm run check on Marbles with the shared full-cucumber.lock. Require clean commits, review and all gates before handoff.

See 12-VERIFICATION.md for the independent checks at fdc5b5fa and bc2fd73d. Recheck the combined tree after the held plans land.
