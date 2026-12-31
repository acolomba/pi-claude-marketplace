---
phase: 08-import-reset-and-command-help
plan: "10"
subsystem: ui
tags: [browser, help, commands, cucumber, keyboard]
requires:
  - phase: 08-08
    provides: Reset recovery controls
  - phase: 08-09
    provides: Settings navigation and pinned comparisons
provides:
  - Contextual Help with focus restoration
  - Read-only references for all 29 commands
  - Direct comparison of all Settings rows and footer hints
affects: [08-11, 08-12, 08-13, 08-14, 08-15]
actuals:
  tokens: 444007
  tasks: 3
  commits: 1
  plan_head_before: 86598f5265555446fd56152e0897773c1830e88b
  plan_head_after: 91241365469d5a31a4974656597c83dadab7b2ec
tech-stack:
  added: []
  patterns: [shared command catalog, scrollable text with actions, raw terminal comparison]
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/command-help.ts
    - test/edge/browser/command-help.test.ts
    - features/plugin/tui/help.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/footer-hints.ts
    - extensions/pi-claude-marketplace/edge/flag-catalog.ts
    - extensions/pi-claude-marketplace/edge/completions/provider.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/footer-hints.test.ts
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-scenarios.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - .fallowrc.json
key-decisions:
  - Keep the 26 shared commands in pin order and append Configure, Help and Marketplace Help.
  - Share scope eligibility and flag names with completion. Keep the browser guide independent of the renderer archive.
requirements-completed: [PBN-09, PBV-03]
coverage:
  - id: D1
    description: Settings and the contextual shortcut open Help and restore focus.
    requirement: PBN-09
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/help.feature#Help opens
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts#Help
        status: pass
    human_judgment: false
  - id: D2
    description: Each command shows its own syntax and flags without changing either scope.
    requirement: PBN-09
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/help.feature#Help describes every plugin and marketplace command
        status: pass
    human_judgment: false
  - id: D3
    description: A missing footer hint, adjacent cell change or shifted Settings row fails the comparison.
    requirement: PBV-03
    verification:
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --self-test
        status: pass
    human_judgment: false
duration: 22min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 10: Contextual Help Summary

Settings ends with Help. Pressing `?` opens it outside editors, and Escape returns from a command to the same action and then to the original page.

## Accomplishments

- `912413654` links the Help actions to read-only documents. The list uses the same scrolling and pointer behavior as Messages and preserves the selected command after a resize.
- The command guide covers Configure, Autoapply Inherit, scope and layer choices, aliases, filters, activation and recovery. The command outline checks the signature, flags and unchanged scope files in a disposable Pi terminal.
- The harness compares every Settings row and the visible hints. The commit intentionally deletes `scripts/tui-unshipped.mjs` and removes its Fallow entry and all three consumers.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=4`. The renderer pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Logs are under `/var/tmp/pbt/p8help/`. All final checks below exited 0.

- `node scripts/tui-scenarios.mjs '^Help (opens|describes every)'` passed 31 cases. `npm run test:cucumber:profile -- --profile adapter` passed the same 31 cases and 643 steps, seed 624434. Builtin selects no examples in this file.
- `node scripts/tui-compare.mjs --self-test` passed 36 tests and matched 26 control frames in `/var/tmp/pbt/pi-tui-compare-3g5Rh9/`. Negative controls rejected changed and missing cells.
- `npm run test:coverage:direct` reached full line, branch and function coverage for plugin-browser, command-help, footer-hints, open-pages, flag-catalog and completions/provider. The Settings pointer test also opens Reset and checks that no command ran.
- `npm run check:features`, `fallow audit --base 86598f526` and the normal commit hook passed. The initial audit prompted simpler shared document titles and separate checks for the historical flag spellings. The first hook requested three blank lines. The rerun passed.
- After the commit, the tracer repeated both entry cases on the pin and in Pi (34 steps, seed 518232) and all 36 comparison tests. See `tracer-*.log` and `/var/tmp/pbt/pi-tui-compare-jXGLXl/`.

## First differences and proof handoff

The two opening paths passed on the pin before implementation. In Pi, End marked Reload now in Settings. On Browse, `?` left the checked plugin in place. The raw comparison flagged the first missing hint at row 40, column 23. See `red.log` and `compare.log`.

The new adapter cases are in `features/plugin/tui/help.feature`. Both opening scenarios have empty tuples. Check the Settings focus after Escape and the checked app after both returns. Faults should shift the selection or clear the check. The outline tuples use moves, command, usage and flags in table order. For each command reject an absent or extra flag or a changed scope file. The shared paths compare reference headings and return focus. The pin spells optional marketplace operands `[name]`, has no Inherit, shows `--limit` alone and lacks Install's `--config` and Reinstall's `--keep-data`. Configure and both typed Help commands share entry through the bootstrap marker. Pi checks their full routes. The pin has no scope files.

The change affects more than ten feature files. The focused run covered Help. Plans 08-11 through 08-14 own deeper form, flag and route checks, existing footer and Settings migrations, and the registry and guide updates. The existing search example still expects an inert question mark until 08-12. N18 keeps its previous case limit until that work. The parent owns the combined gates and full suite.

## Deviations from Plan

The three tasks share a single green commit as the plan permits. The Fallow support entry and a focused Cucumber step for the command headings were necessary outside the listed paths. No command parser or handler changed. The parent owns STATE and ROADMAP updates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Verified the three new files and the implementation commit. GSD accepted all three coverage entries without errors.
