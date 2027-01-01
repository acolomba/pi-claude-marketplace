---
phase: 17-plugin-sources
plan: "01"
subsystem: platform
tags: [npm, tar, archive, containment]
requires: []
provides:
  - Script-free npm package acquisition and bounded extraction
  - Shared archive file and link writer
  - Loopback registry plugin scenarios
affects: [17-02, 17-04, 17-09]
actuals:
  tokens: 30185
  tasks: 3
  commits: 1
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
tech-stack:
  added: [npm-package-arg, tar-stream, yauzl, "@types/npm-package-arg", "@types/yauzl"]
  patterns: [exclusive private staging, deferred symlinks]
key-files:
  created:
    - extensions/pi-claude-marketplace/platform/npm-source.ts
    - extensions/pi-claude-marketplace/platform/archive-writer.ts
    - extensions/pi-claude-marketplace/platform/package-tar.ts
    - features/plugin/npm-source.feature
    - features/step_definitions/plugin/npm-source.steps.ts
  modified: [package.json, package-lock.json, features/lib/npm-registry.ts]
key-decisions:
  - "D-CPL17-01 keeps npm acquisition separate from lockfile installs."
  - "D-CPL17-02 supplies the entry and payload limits for both readers."
requirements-completed: [PSRK-01, PSRK-02]
coverage:
  - id: npm-pack
    description: "The system npm client packs an isolated scoped release with scripts disabled."
    requirement: PSRK-01
    verification:
      - kind: unit
        ref: "test/platform/npm-source.test.ts"
        status: pass
    human_judgment: false
  - id: bounded-tar
    description: "TAR input and extracted members stay inside their byte and directory boundaries."
    requirement: PSRK-01
    verification:
      - kind: unit
        ref: "test/platform/package-tar.test.ts"
        status: pass
    human_judgment: false
  - id: archive-writes
    description: "Both readers share exclusive writes and validate links before promotion."
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/platform/archive-writer.test.ts"
        status: pass
    human_judgment: false
  - id: registry-fixture
    description: "Registry scenarios resolve and lockfile installs retain their behavior."
    verification:
      - kind: other
        ref: "npm run check:features"
        status: pass
      - kind: integration
        ref: "features/plugin/package-dependencies.feature"
        status: pass
    human_judgment: false
duration: 17min
completed: 2026-12-30
status: complete
---

# Phase 17 Plan 01: Plugin packages from npm

**The user's npm client fetches one release into private staging. A shared writer checks paths, entry sizes and link targets before promotion.**

## Accomplishments

- Rechecked all five named packages with GSD. All returned OK. Installed the audited versions with scripts disabled. No peer floor changed.
- `materializeNpm(source, work, tree, signal?, run?)` returns the verified tree. It checks the final selector, the user's default registry for HTTP, the command result, the sole tarball and its extracted manifest.
- `createArchiveWriter(root, limits?)` supplies awaited `directory(name)`, `file(name, body, size, mode?)`, `link(name, target)` and `finish()`. The caller owns cleanup and promotion. Limits cover entries, per-file bytes and total bytes. The TAR reader also caps the full inflated stream, including headers and padding.
- The registry fixture offers a real plugin with failing lifecycle hooks and an unavailable dependency.

## Verification

Node 26.15.1 and npm 11.21.3 on features/gaps5. The local checks ran on the shared working tree based on 3c2ecf1d9.

- GSD classified three targeted TAP failures as RED_EVIDENCE_OK. The initial interfaces accepted an alias in the version field, an archive path containing a parent segment, and a TAR member outside package/. All failed on missing rejections. The scoped loopback npm pack tracer passed twice.
- Direct coverage of npm-source, archive-writer, package-tar and package-manager passed at 100% for lines, functions and branches. The adapter cases include forged artifacts, bad streams, exact budgets, one over each limit and script markers.
- The first adapter run of the registry scenario failed at the success assertion after the install command. The result had error severity and no reload. All setup steps completed. The feature gate passed and all 22 package-dependencies scenarios passed under the adapter profile. After integration all five npm scenarios passed with one adapter worker, including lifecycle upgrades, uninstall, pinned selectors, an override on a separate HTTPS host, and a direct HTTPS tarball. All 74 steps passed.

## Deviations from Plan

- The feature gate requires the title `Plugin npm source` for npm-source.feature. The requested scenario title is unchanged.
- The coordinator owns the narrow package-manager import exception and the shared commit.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
