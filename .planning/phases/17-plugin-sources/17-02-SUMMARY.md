---
phase: 17-plugin-sources
plan: "02"
subsystem: platform
tags: [archive, https, zip, containment]
requires: [17-01]
provides:
  - Bounded HTTPS archive downloads
  - Sequential ZIP extraction into private staging
  - Local archive host scenarios and a ZIP fixture builder
affects: [17-04, 17-08, 17-09]
actuals:
  tokens: 10912
  tasks: 3
  commits: 1
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
tech-stack:
  added: []
  patterns: [manual redirects, sequential extraction, deferred symlinks]
key-files:
  created:
    - extensions/pi-claude-marketplace/platform/archive-download.ts
    - extensions/pi-claude-marketplace/platform/archive-zip.ts
    - features/lib/plugin-archive.ts
    - features/plugin/archive-source.feature
    - features/step_definitions/plugin/archive-source.steps.ts
  modified:
    - extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts
    - rule-packs/architecture.json
key-decisions:
  - "D-CPL17-02 restricts the transport, credentials, archive layout and expansion budgets."
requirements-completed: [PSRK-02]
coverage:
  - id: download-archive
    description: "HTTPS downloads validate each target, apply header policy and verify the bytes before extraction."
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/platform/archive-download.test.ts"
        status: pass
    human_judgment: false
  - id: extract-zip
    description: "The ZIP reader enforces bounds and keeps links inside the selected plugin root."
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/platform/archive-zip.test.ts"
        status: pass
    human_judgment: false
  - id: archive-scenarios
    description: "A local HTTPS host records headers and exercises checksum and path refusals."
    requirement: PSRK-02
    verification:
      - kind: other
        ref: "npm run check:features"
        status: pass
    human_judgment: false
duration: 26min
completed: 2026-12-30
status: complete
---

# Phase 17 Plan 02: Plugin archives over HTTPS

**A checked download and a sequential ZIP reader produce the plugin root inside private staging. The caller owns promotion and cleanup.**

## Accomplishments

- The downloader reuses the hosted catalog host check. It applies a single deadline, follows up to five redirects and drops all supplied headers permanently when the origin changes. Helper headers override entry values. Failures hide request data.
- The ZIP reader checks entry counts, sizes, expansion, CRC and link targets. It accepts the root or one enclosing directory and verifies containment again against the selected root.
- The local host serves real ZIPs. The scenarios check allowed and filtered headers, compare saved files on refusal and distinguish a wrong checksum from an unsafe path.

## Verification

Node 26.15.1 on features/gaps5, based on 3c2ecf1d9.

- GSD accepted the initial TAP failures for a loopback destination and a wrapped plugin. Both cases passed after implementation. The download tracer passed twice, including the 213-test hosted catalog and credential checks.
- Direct coverage reached 100% of lines, branches and functions for archive-download, archive-zip and hosted-manifest-fetch. A forged uncompressed size exposed a stream error before the writer started consuming it. Opening each stream on first consumption fixed the error.
- The positive command scenario against the earlier checkout passed setup and failed on install severity. The feature gate passed. The integrated archive cases are also exercised in 17-09.
- The adapter sampling covered hosted catalogs, component lifecycle scenarios and status freshness. Of 139 scenarios, 137 passed immediately. Two reached the Pi startup timeout. Both passed on the isolated rerun.

## Deviations from Plan

The feature gate requires the title `Plugin archive source`. The coordinator owns the shared implementation commit. The draft token count covers the measured diff only.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
