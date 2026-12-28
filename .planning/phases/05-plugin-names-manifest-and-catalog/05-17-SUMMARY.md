---
phase: 05-plugin-names-manifest-and-catalog
plan: "17"
subsystem: plugin-resolution
tags: [settings, manifest, info, parity]
requires:
  - phase: 05-16
    provides: Plugin display fields and bounded manifest reads
provides:
  - Honored settings detection for partial installs
  - A bounded final info note for ineffective fields
  - A catalog example and parity decisions for settings and binaries
affects: [PAGT-07, PLDG-09, plugin-info]
actuals:
  tokens: 383272
  basis: touched
  tasks: 3
  commits: 3
  plan_head_before: 1b9ebe0cefb02392acc4de462f496d39a1abeb51
  plan_head_after: 30aed162507d88ef2c82ceeeb41fc47997f130db
tech-stack:
  added: []
  patterns: [ManifestBoundary, displayText]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/plugin-settings.ts
    - extensions/pi-claude-marketplace/domain/manifest-fields.ts
    - test/domain/plugin-settings.test.ts
    - test/domain/manifest-fields.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/unsupported-components.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - features/plugin/partial-install.feature
    - features/plugin/info.feature
    - parity/manifest.json
    - parity/plugin-components.json
    - docs/output-catalog.md
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-10 limits partial settings to usable agent and subagentStatusLine values and names ineffective fields in info."
  - "D-CPL5-11 closes BINP-01 under D-CPL-07 and retains the official marketplace warning."
patterns-established:
  - "Apply one honoredSettings rule to both the resolver and the info note."
requirements-completed: [PMNF-05, PMNF-06]
coverage:
  - id: D1
    description: Only usable settings count toward partial installation.
    requirement: PMNF-05
    verification:
      - kind: unit
        ref: test/domain/plugin-settings.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/partial-install.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Info names unused fields last and bounds the displayed names.
    requirement: PMNF-05
    verification:
      - kind: unit
        ref: test/domain/manifest-fields.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/info.feature
        status: pass
    human_judgment: false
  - id: D3
    description: The ledger records why binaries do not apply and official plugins retain the warning.
    requirement: PMNF-06
    verification:
      - kind: unit
        ref: test/domain/unsupported-components.test.ts
        status: pass
      - kind: other
        ref: npm run check:parity
        status: pass
    human_judgment: true
    rationale: The maintainer must review the undocumented Claude Code 2.1.358 account and download contract.
duration: 36 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 17: Plugin settings and unused manifest fields Summary

**Plugins with unrelated settings install normally. Info names ignored fields from the displayed manifest and keeps the original reasons and severity.**

## Performance

- Started 2026-12-28T20:13:28Z
- Completed 2026-12-28T20:50:09Z
- Duration 36 min
- 3 tasks and 27 files before this summary
- The token estimate uses characters divided by four for the task diff, read material and verification logs.

## Accomplishments

- The resolver reads only usable settings and removes a stale partial mark on reinstall or the next version.
- Info shows up to ten cleaned names of 40 code points each, in order, then counts the rest.
- The catalog covers the note. The ledger keeps settings open for PAGT-07 and marks binaries as not applicable.

## Task Commits

1. `c98ad74bb` fix: install plugins with unrelated settings without --partial
2. `b860e1f92` feat: name plugin.json fields that have no effect in info
3. `30aed1625` docs: describe honored settings and fields with no effect

## Files Created/Modified

- In the domain, `resolveStrict` calls `preflightStages` and passes its boundary to `addUnsupportedKindNotes`. That function calls `readPluginSettings` before `collectUnsupportedKinds` checks `declaresHonoredSettings`. The latter no longer probes for a file or accepts a raw settings field. The four domain modules and their paired tests cover these rules and field selection.
- For PAGT-07 the interface is `readPluginSettings(boundary: ManifestBoundary, manifest: Readonly<Record<string, unknown>> | null, readText: (path: string) => Promise<string>): Promise<HonoredSettings | undefined>`. The callback checks regular files before reading and rejects other kinds with ENOENT. An honored file wins as a whole. Otherwise only the plugin manifest supplies defaults.
- In `orchestrators/plugin/info.ts`, the scope caller reaches `buildBlock`, then `wrapBlock` directly or through `invalidManifestBlock`. The display helper passes the same shown copy to `pluginDisplay` and `noEffectFieldsNote`. Only nonfailed rows append the note. Existing installed-copy tests now check category on dropped disabled, dropped partial, refused and uncached entries. The earlier display precedence scenario gained category and tags before and after install. Tests also check fetch, HTTP hosts, options and workflow notes.
- The two feature files, JSON reference, output catalog, PRD, catalog fixture and three catalog tests, two ledger files and their three rendered pages, project decisions, structure map and changelog describe the resulting behavior.

## Verification

Node v26.15.1. Normal hooks passed on each task, including every direct pair for the catalog fixture. The focused adapter runs used three workers and original deadlines.

- Before the fix the unrelated file returned error severity and reinstall still reported unsupported component. The agent scenario passed on the baseline. Removing the file read let alpha install. Removing the fallback let beta install. Both mutations were reverted. The tracer passed again after commit.
- Before the info change both the new scenario and the earlier display precedence scenario lacked the expected plugin notes.
- On `30aed1625` all three task verification commands exited 0. Direct coverage reached 100% for plugin-settings, plugin-resolver, unsupported-components, manifest-fields and plugin/info. JSON output and manifest agreement tests passed. The install files passed 64 scenarios and info passed 29.
- The nine additional files passed all 316 scenarios on `b860e1f92`. Task 3 changed documentation, parity and catalog tests only.
- Catalog contract, parser and wire passed with 400 states, 418 presentations and 77,489 UTF-8 bytes. Parity, feature validation, formatting and `npm run --silent check:static` passed. All task acceptance counts matched. The full relative plan path returned both ready IDs. The parent owns the combined gate and shared records.

## Decisions Made

D-CPL5-10 and D-CPL5-11 await maintainer review. Claude Code 2.1.358 supplied the observed binaries behavior. The binary check is unchanged. No file download or account request was added. The changelog says `usable` because a malformed value also has no effect.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

The archive had no draft for this plan. Implementation followed the current tree. The first hook found lint, type narrowing and resolver test complexity issues. Separating settings cases and correcting the guard and formatting cleared them. The new example added 208 bytes to the pinned total. The repository requires conventional subjects without plan IDs, so the task ledger and ancestry checks establish the commits independently of subject matching.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

Real links and simulated non-regular files cover containment and skipped reads. Debug lines omit file contents. The existing lack of a file size limit remains accepted.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-18. Keep the unused-field note last when adding engine advisories.

## Self-Check: PASSED
