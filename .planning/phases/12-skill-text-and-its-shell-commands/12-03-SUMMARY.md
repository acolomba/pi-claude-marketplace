---
phase: 12-skill-text-and-its-shell-commands
plan: "03"
subsystem: skills
provides: [bounded PDF text]
requirements-completed: []
---

# PDF references

Typed skills and commands use unpdf 3.1.1 to extract authored PDF references. Files over 262,144 bytes, documents over 100 pages and extracted text over the byte limit are skipped. Malformed documents do not abort expansion.

## Verification

Commit fdc5b5fa passed the commit hook, focused scenarios and full check on Node 24.15.0. See 12-VERIFICATION.md for scope and remaining gaps.

## Threat Flags

The parser runs in process. Input and result limits leave CPU and memory use on an individual page unbounded.
