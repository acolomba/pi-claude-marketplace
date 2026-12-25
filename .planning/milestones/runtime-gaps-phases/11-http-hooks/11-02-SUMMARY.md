---
phase: 11-http-hooks
plan: "02"
subsystem: hooks
tags: [http, dns, ipv6, hooks]
requires:
  - phase: 11-01
    provides: HTTP hook decisions and upstream measurements
provides:
  - Shared IPv6 expansion and separate catalog and hook policies
  - One guarded POST with checked DNS answers and bounded response text
  - A five-argument HTTP executor behind the closed handler gate
affects: [11-06, 11-07, HTYP-03, HTYP-04]
tech-stack:
  added: []
  patterns: [Injected DNS and address checks, per-request Node agent]
key-files:
  created:
    - extensions/pi-claude-marketplace/shared/ipv6.ts
    - test/shared/ipv6.test.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/http-address.ts
    - test/domain/components/hooks/http-address.test.ts
    - extensions/pi-claude-marketplace/platform/http-hook-request.ts
    - test/platform/http-hook-request.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
    - test/bridges/hooks/http-exec.test.ts
  modified:
    - extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts
    - test/platform/hosted-manifest-fetch.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - test/bridges/hooks/handler-router.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
    - rule-packs/architecture.json
key-decisions:
  - "The socket receives only the addresses checked in one lookup. A single refusal rejects the whole answer."
  - "The router supplies the HTTP ports to dispatchHttpHook and retains the command-only admission gate."
requirements-completed: []
actuals:
  tokens: 11104
  tasks: 3
  commits: 2
plan_head_before: 6932592b0cc5d4025391819c8b174f8d01177ec1
plan_head_after: ffd0de4694e216c08549adfdd53bc2f81452b496
duration: 26min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 02: Guarded HTTP hook requests Summary

One synthetic PreToolUse hook posted its translated Bash call to a loopback listener. The shared JSON reader returned the listener's denial. Installed HTTP hooks remain disabled.

## Task Commits

1. `6bac65bb` moved IPv6 expansion into a shared module. It handles dotted tails and rejects malformed input. The catalog still uses its own redirect rules.
2. `ffd0de46` delivered tasks 2 and 3 together as planned. The adapter, import exemption and first caller must pass the production reachability check in the same commit.

## Verification

Node v26.15.1 ran the isolated owner tests, direct coverage, type checking and Fallow. Each plan check passed with exit 0. Both commits passed `npm run check:commit` and the other commit hooks. The first attempt at the decoder commit found a missing blank line. The corrected commit passed, then the tracer passed again. The orchestrator owns the combined-tree `npm run check` and phase records.

- All 82 decoder and hosted catalog tests passed. Mocked fetch kept redirect and credential checks offline.
- The 112 address cases and 19 transport cases covered the two DNS callback shapes, mixed answers, cancellation, interrupted responses, upgrades and oversized bodies. The local server received exact UTF-8 JSON bytes, Basic authentication and the original Host after one lookup. A second listener received no request for 301, 302, 303, 307 or 308.
- All 29 bridge and router cases passed. A non-2xx body could not block the call. The failure and debug test found neither the supplied password nor the API key.
- All seven source and test pairs reached 100% direct line, function and branch coverage. Fallow reported zero architecture issues. Only the hook adapter gained an exemption. The fetch rule stayed unchanged.
- Tests used ephemeral loopback listeners and injected resolution. No test contacted external DNS or a remote service.

## TDD evidence

The GSD classifier returned `RED_EVIDENCE_OK` for each isolated TAP report. The reports and semantic assessments are in the ignored worktree directory `.gsd/tdd-evidence/11-02/`.

1. The catalog decoder left dotted octets in the mapped address. Its expected suffix was `a9fea9fe`.
2. The unwired transport gave status 0 and an empty body. The listener's expected reply was 200 and `ok`.
3. The unwired bridge returned `noop` for a tool call the local server denied. The expected decision was `block` with reason `restricted`.

## Deviations from Plan

The project requires passing owner tests in each commit. The failing tests stayed in local evidence until the passing implementation could ship with them. The executor takes five handler arguments after the router supplies its ports through `dispatchHttpHook`. The adapter also closes a 101 upgrade socket because Node passes it to the client outside the agent pool.

## Pending maintainer review

D-RG11-01 through D-RG11-06 remain pending. The current adapter checks literals before selecting an agent. Plan 11-06 must distinguish actual proxy routes from direct and NO_PROXY routes, and verify TLS and cancellation. Later plans add live policy, header handling, failure presentation and admission. HTYP-03 and HTYP-04 remain open.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 14 implementation and test inputs and this summary exist. Both task commits are ancestors of HEAD.
