---
phase: 12-skill-text-and-its-shell-commands
plan: "04"
subsystem: skills
provides: [native image blocks]
requirements-completed: [PSKL-04]
---

# Images in inline invocations

Inline skill and command invocations use Pi image detection and resizing. User images precede authored images. The model log tests compare distinct payloads and MIME types. Fork tasks still accept text only.

## Verification

Commit fdc5b5fa passed the commit hook, focused scenarios and full check on Node 24.15.0. See 12-VERIFICATION.md for scope and final results.

## Threat Flags

Only authored references trigger reads. Tests cover image limits and dynamic references. No change to Pi or fork routing.
