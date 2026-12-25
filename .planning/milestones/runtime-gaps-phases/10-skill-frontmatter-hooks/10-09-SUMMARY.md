---
phase: 10-skill-frontmatter-hooks
plan: "09"
subsystem: hooks
tags: [hooks, skills, once, cucumber]
status: complete
requires: [10-08]
provides:
  - Successful skill hook runs spend their once slots
  - SkillHookChange and HooksRuntime.skillHookChanges for session replay
affects: [10-10, 10-11, 10-12]
requirements-completed: []
---

# Skill hooks that run once

A skill's `once` hook leaves the routing table after its first successful run.
A new start arms it again. D-RG10-03 applies to each copy of a merged hook.
The runtime reports changes for the session writer under D-RG10-02.

## Commits

1. `314f7ac2` marks successful runs, spends a slot and removes its route.
2. `a7e7efff` keeps failed and blocked hooks, tracks merged copies and handles background starts.
3. `87b89c9e` reports each newly spent slot and each plugin removal. A listener failure writes a debug line and leaves routing intact.

## Decisions and deviations

- The merged route carries the last copy's identity. Each copy finds its own share by start number so a stale result cannot spend a later start's slot.
- The background registry catches spawn failures. Its return value distinguishes a successful launch from a failure. The background rule still needs upstream confirmation.
- A drop reports removal even if the plugin has no active share. Project cleanup uses a narrower runtime view, so the routing state and event router types also expose the listener.
- The first two commits survived the pause. The maintainer chose to finish the third task manually.

## Verification

The first two tasks added four scenarios. The failure and block cases needed mutations of both success guards to fail. The new listener tests failed before implementation. The runtime, overlay, routing state and router tests then passed. The commit hook passed after two lint fixes.

On Node v26.15.1, `npm run check` exited 0 on the clean combined tree at `87b89c9e`. All 2,895 adapter scenarios and 257 built-in scenarios passed. Direct coverage passed with 459 LCOV records.

## Threat Flags

None outside the plan's threat model. T-10-20 covers unsuccessful runs. T-10-36 covers stale starts and merged copies. A listener failure logs only the change kind.
