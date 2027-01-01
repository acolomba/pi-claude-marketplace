---
phase: 05-plugin-names-manifest-and-catalog
plan: "16"
subsystem: ui
tags: [browse, pi-tui, plugin-display, parity]
requires:
  - phase: "05-06"
    provides: Plain text and web link validation
  - phase: "05-14"
    provides: Display fields on list rows
  - phase: "05-15"
    provides: Bounded offline manifest reads
provides:
  - Plugin labels and offline action details in browse
  - Installed copy fallback and bounded text on resize
  - Display field evidence in the parity ledger
affects: [browse, info, parity]
actuals:
  tokens: 114198
  tasks: 3
  commits: 3
  plan_head_before: c0433e237f140f2c9fe92d0b0066823c8cbb48aa
  plan_head_after: fd3ee52a0b1350b12875344643c9b9dda9bb7069
tech-stack:
  added: []
  patterns: [Offline manifest selection, screen generation checks]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/plugin-details.ts
    - test/orchestrators/plugin/plugin-details.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/picker.steps.ts
    - features/plugin/browse.feature
    - parity/manifest.json
    - parity/marketplaces.json
key-decisions:
  - D-CPL5-05 keeps the plugin name as the item value and shows the install key under a distinct display title.
  - The picker omits long links and caps the description at six wrapped lines.
patterns-established:
  - Keep the same SelectList when details arrive and discard responses for an earlier screen.
requirements-completed: [PMNF-01]
coverage:
  - id: D1
    description: Picker labels, install keys and safe offline details
    requirement: PMNF-01
    verification:
      - kind: e2e
        ref: "features/plugin/browse.feature :: The plugin picker shows the display name, and its action screen the install key, author, description, and links"
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Installed fallback, independent actions and visible rows on resize
    requirement: PMNF-01
    verification:
      - kind: e2e
        ref: "features/plugin/browse.feature :: Two plugins with one display name stay apart in the plugin picker"
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/plugin-details.test.ts
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Shipped parity rows and Claude Code 2.1.358 observation record
    requirement: PMNF-01
    verification:
      - kind: other
        ref: npm run check:parity
        status: pass
      - kind: other
        ref: "Compared the log with 05-RESEARCH-B.md section 4 and the older sections with the base commit"
        status: pass
    human_judgment: false
duration: 32 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 16: Plugin picker details Summary

**Browse labels plugins by display name, keeps actions tied to the install key and fills in author and link details from local files.**

## Performance

- Started 2026-12-28T19:14:05Z
- Completed 2026-12-28T19:45:33Z
- Duration about 32 minutes
- 3 tasks and 21 files before this summary
- Token estimate covers the diff and selected readings. It excludes verification output.

## Accomplishments

- The action screen opens immediately. It shows the install key under a distinct display name and keeps the selection when local details arrive.
- A dropped or refused entry or an uncached pin can use the installed copy. Duplicate labels retain separate actions. Long descriptions wrap again on resize.
- Three parity rows now cite scenarios. The observation log records the supplied 2.1.358 study and preserves both older sections.

## Task Commits

1. `a90848c70` feat: show display names and plugin details in browse
2. `cb00f06ef` fix: keep browse actions visible and read installed plugin details
3. `fd3ee52a0` docs: record plugin picker behavior and display field parity

## Files Created/Modified

- The new plugin-details module and its paired test cover catalog lookup, precedence and containment. Operations binds the Node reader and presence probe. Browse supplies both loaders to PluginBrowser. Each changed source has its paired tests.
- The terminal driver, picker steps, browse feature and Cucumber rules separate details from selectable rows.
- The observation log, two ledgers, three generated pages, structure map, D-CPL5-05 and changelog record the behavior and evidence.

## Callers traced

- Registration constructs makeBrowseHandler. Its custom UI factory and the browser unit fixtures construct PluginBrowser. The marketplace selection opens loadPlugins, then buildPluginsList. Selecting a plugin and backing out of scope selection both call showActions. All four screens call rebuild. The action callback closes the picker before dispatch.
- The picker steps and scripts/tui-verify.mjs consume currentPickerScreen and choosePickerRow. Only the latter waits for the final action notice. The test helpers makeBrowser and browserOverRows feed the picker tests.
- The handler uses the operations binding. The details loader follows info's buildBlock through the selected scope, catalog lookup, offered boundary, installedCopyReadOptions and readShownManifest. The catalog substitutes an unsupported source for refused entries, so their offered tree cannot supply details.

## Decisions Made

D-CPL5-05 keeps labels separate from keys. Short fields stop at 100 code points. A canonical web link over 150 characters is omitted whole. The description stops at 4,096 code points and six lines. These limits await maintainer review with the decision. Pi displays links as text. No new network seam or dependency was added.

## Verification

Both scenarios ran against the original picker before any production edits. The first saw `[available] alpha` in place of `[available] Alpha Tools`. The second saw `[installed] alpha` and `[installed] beta` in place of the two `[installed] Tools` rows. Both now pass. Info identifies alpha and uninstall leaves only beta. The original scenarios retained their titles and rows.

The committed tracer passed all 18 browse scenarios again. Task 2 passed 19. The final adapter run used three workers and unchanged deadlines for browse, list, search and info. All 140 scenarios and 1,522 steps passed. No built-in profile tags selected these files.

| Source | Direct lines, functions, branches |
| --- | --- |
| edge/browser/plugin-browser.ts | 100%, 100%, 100% |
| edge/handlers/plugin/browse.ts | 100%, 100%, 100% |
| orchestrators/plugin/plugin-details.ts | 100%, 100%, 100% |
| orchestrators/plugin/operations.ts | 100%, 100%, 100% |
| edge/register.ts | 100%, 100%, 100% |
| orchestrators/plugin/info.ts | 100%, 100%, 100% |

All three commit hooks passed. The final static check passed including Fallow, formatting, parity and the feature gate (4,003 scenarios and 851 steps). All acceptance counts passed. Neither ledger nor any other parity file mentions PMNF-01. The older observation sections match the base byte for byte.

### Action screens

Text captures from PluginBrowser.render with the identity theme and trailing padding removed. Both frames took 17 rows. The plan calls for these captures in place of the Playwright test because the required browser revision was unavailable in the planning environment.

```text
80 × 24
────────────────────────────────────────────────────────────────────────────────
 Action: Alpha Tools
 alpha@acme
 Version: 1.0.0
 Author: Ann Author
 Formats code on every save. Formats code on every save. Formats code on every
 save. Formats code on every save. Formats code on every save. Formats code on
 every save. Formats code on every save. Formats code on every save. Formats
 code on every save. Formats code on every save. Formats code on every save.
 Formats code on every save. Formats code on every save. Formats code on every
 save. Formats code on every save. Formats code on every save. Formats code ...
 Homepage: https://example.com/alpha
 Repository: https://github.com/acme/alpha
→ Install                         install alpha@acme (choose scope next)
  Info                            info alpha@acme --scope user
 ↑↓ navigate • enter select • esc back
────────────────────────────────────────────────────────────────────────────────

120 × 40
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 Action: Alpha Tools
 alpha@acme
 Version: 1.0.0
 Author: Ann Author
 Formats code on every save. Formats code on every save. Formats code on every save. Formats code on every save.
 Formats code on every save. Formats code on every save. Formats code on every save. Formats code on every save.
 Formats code on every save. Formats code on every save. Formats code on every save. Formats code on every save.
 Formats code on every save. Formats code on every save. Formats code on every save. Formats code on every save.
 Formats code on every save. Formats code on every save. Formats code on every save. Formats code on every save.
 Formats code on every save. Formats code on every save. Formats code on every save. Formats code on every save. For...
 Homepage: https://example.com/alpha
 Repository: https://github.com/acme/alpha
→ Install                         install alpha@acme (choose scope next)
  Info                            info alpha@acme --scope user
 ↑↓ navigate • enter select • esc back
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
```

## Deviations from Plan

Both red scenarios ran together before task 1 to avoid reversing a committed change. Each landed with its assigned task. The archive had no 05-16 patch. The description extends pi-tui Text to reuse its margins, wrapping and invalidation. The handler test uses 120 columns because pi-tui clips the uninstall description at 80. The changelog uses one sentence to follow the project skill. No user-facing wording changed from the requested picker layout.

## Issues Encountered

The hook flagged a Markdown space, TypeScript library support for Promise.withResolvers, formatting and an untyped spy. The fixes use the existing promise pattern and a typed callback. The clone fixture now uses the canonical URL. All checks passed without bypasses.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-17. The full relative plan path returned PMNF-01 as ready. The orchestrator owns the shared files and post-merge checks.

## Self-Check: PASSED
