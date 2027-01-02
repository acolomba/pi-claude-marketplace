---
phase: 12-skill-text-and-its-shell-commands
plan: "01"
subsystem: skills
provides: [directory listings, ordered Bash output, search exit handling]
requirements-completed: []
---

# Folder references and shell results

Commit b1ea5fd09eeb7f947a4ee1d6233ec6d40cfb5037 adds nonrecursive directory listings for authored references. The reader takes at most 501 directory entries to show 500 and a truncation notice. Bash redirects its error descriptor before running the script. The script inherits the same environment. A single supported search or comparison can return 1 without failing the invocation. At this checkpoint PowerShell diagnostics remained separate. Plan 05 added ordered capture.

## Verification

The alternating writes, directory listing and search miss each failed without the change. After the change the commit hook passed. Node 26.13.1 passed the focused scenarios but failed the unrelated MU-5 test on different paths in EISDIR errors. The same marketplace pair passed on the CI major, Node 24.15.0. On that runtime, npm run check:merge exited 0 on the clean commit with 643 direct coverage records. The locked adapter run of the skill and slash-command invocation files exited 0 with 58 scenarios and 765 steps. No final phase verification or integration claim.

## Threat Flags

Only the authored reference scan supplies directory names. The reader does not descend into children. The shell uses the existing invocation path. No new network access or write root.
