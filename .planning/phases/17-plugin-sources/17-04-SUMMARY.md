---
phase: 17-plugin-sources
plan: "04"
subsystem: plugin-sources
tags: [npm, archive, consent]
provides: ["Resolve each source into a private plugin copy"]
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
key-files:
  modified: ["extensions/pi-claude-marketplace/domain/source.ts", "extensions/pi-claude-marketplace/domain/components/plugin.ts", "extensions/pi-claude-marketplace/domain/plugin-resolver.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts"]
requirements-completed: [PSRK-01, PSRK-02, PSRK-03]
coverage:
  - id: sources-04-1
    description: "Validate package selectors at the entry boundary."
    requirement: PSRK-01
    verification:
      - kind: unit
        ref: "test/domain/source.test.ts"
        status: pass
    human_judgment: false
  - id: sources-04-2
    description: "Require a prepared archive root for installation."
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/domain/plugin-resolver.test.ts"
        status: pass
    human_judgment: false
  - id: sources-04-3
    description: "Bind a command to the approved catalog entry."
    requirement: PSRK-03
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/source-snapshot.test.ts"
        status: pass
    human_judgment: false
completed: 2026-12-30
status: complete
---

# Resolve each source into a private plugin copy

The entry parser distinguishes npm, HTTPS ZIP and command sources without changing marketplace source parsing. An invalid entry reports a local error. The resolver passes a verified root to the existing manifest checks. Staging and promotion happen inside the selected scope. The installed record holds a key, content revision and source digest. It omits credentials and command text.

## Verification

The parser, component checks, resolver and snapshot tests exercise malformed inputs, offline lookup, failure cleanup and all three adapters. The initial parser tests failed before the new cases were implemented.

## Deviations from Plan

The source adapters, their callers and the tests share one implementation commit. The repository checks unused exports and direct coverage together. The combined tree exercises all providers through the production resolver.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Review corrections

The content revision includes raw file bytes, executable permissions, link targets and directory names. It forms the suffix of a fresh snapshot key. A separate lease keeps the candidate visible to the installation while other processes sweep unreferenced directories. Scope collection skips reserved candidates. A missing directory requires an update.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
