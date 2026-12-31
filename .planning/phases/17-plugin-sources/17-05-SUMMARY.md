---
phase: 17-plugin-sources
plan: "05"
subsystem: persistence
tags: [snapshots, ownership, dependencies, mcp]
requires:
  - phase: 17-04
    provides: Per-install snapshot markers
provides:
  - Snapshot record validation and owner checks
  - Locked reference-aware cleanup
  - Offline installed dependency and MCP reads
affects: [17-06, 17-07, 17-08]
actuals:
  tokens: 44428
  tasks: 3
  commits: 1
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
tech-stack:
  added: []
  patterns: [explicit snapshot ownership, guarded manifest reads]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/domain/clone-key.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/own-manifest-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
key-decisions:
  - "Require a snapshot key and an exact scoped path before admitting installed copies."
requirements-completed: [PSRK-01, PSRK-02, PSRK-03]
coverage:
  - id: snapshot-record
    description: "Stored markers round-trip and reject malformed keys."
    verification:
      - kind: unit
        ref: "test/persistence/state-io.test.ts"
        status: pass
      - kind: unit
        ref: "test/domain/clone-key.test.ts"
        status: pass
    human_judgment: false
  - id: snapshot-gc
    description: "Targeted and full sweeps protect surviving records and collect abandoned copies."
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/clone-gc.test.ts"
        status: pass
    human_judgment: false
  - id: snapshot-read
    description: "Installed dependencies and stored MCP servers are checked against the scoped owner."
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/dependency-index.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/dependency-declaration-read.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/own-manifest-read.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/mcp/recorded-servers.test.ts"
        status: pass
    human_judgment: false
duration: 7min
completed: 2026-12-30
status: complete
---

# Phase 17 Plan 05: Snapshot ownership across reload

**Snapshot keys identify one direct child of the scoped clone directory. Cleanup, manifest reads and stored MCP registration enforce that ownership offline.**

## Accomplishments

- The optional record stores a snapshot key, a content revision and a digest of the acquisition identity. Legacy Git and marketplace records retain their read behavior.
- Under the existing state lock, cleanup protects live copies, checks the cache directory before enumeration and excludes unknown files. Snapshot keys never derive Git mirrors.
- Installed dependency lookup reads the owned copy first and retains the absent-manifest fallback. A forged key, a sibling path or a redirected owner fails closed.

## Verification

Node 26.15.1 on features/gaps5 based on 3c2ecf1d9. GSD classified all three targeted TAP failures as RED_EVIDENCE_OK. The initial reader accepted a parent segment in a key, both sweeps deleted a live snapshot, and dependency lookup returned the catalog's lib in place of the installed kit.

The state, clone-key and compatibility tracer passed twice with 250 cases. Direct coverage passed with 100% lines, functions and branches on each of the seven changed production files.

The adapter run passed 74 of 81 cases including the new registry installation. Seven sessions timed out during Pi startup. Rerunning those exact lines with two workers passed 7 of 7 cases and 117 steps. This covers all requested uninstall, prune and MCP source scenarios. The built-in MCP run passed all 10 cases and 146 steps. A focused lint rerun passed after the GC loop delegated key selection to a function shared by Git and snapshot records.

## Deviations from Plan

- Matched the integration record's identity digest in addition to key and revision.
- Extended the own-manifest-read pair so an unverified owner refuses access before any manifest read. This avoids an invented path for a rejected record.
- The coordinator owns the shared commit.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
