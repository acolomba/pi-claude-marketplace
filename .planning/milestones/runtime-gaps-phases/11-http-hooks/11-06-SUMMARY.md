---
phase: 11-http-hooks
plan: "06"
subsystem: hooks
tags: [http, proxy, tls, cancellation]
requires:
  - phase: 11-02
    provides: Checked lookup and bounded HTTP hook adapter
provides:
  - Node proxy selection with direct address checks on NO_PROXY matches
  - TLS identity tied to the URL and cancellation during CONNECT
  - Local proxy, certificate, stream and timeout regression cases
affects: [11-07, 11-10, HTYP-03, HTYP-04]
tech-stack:
  added: []
  patterns: [Per-request native agents, isolated startup trust, loopback proxy fixtures]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/platform/http-hook-request.ts
    - test/platform/http-hook-request.test.ts
key-decisions:
  - "For a refused literal, a disconnected HTTP request asks Node to apply NO_PROXY to the same hostname and port."
  - "The URL controls TLS identity even when a hook overrides Host. The abort signal also covers the socket during CONNECT."
requirements-completed: []
actuals:
  tokens: 5964
  tasks: 2
  commits: 2
plan_head_before: afa01398bf5a971eb016253f206ecc38612e4c10
plan_head_after: cc6d10ca3d935d9d010bd0edb78ba51cf466f4cc
duration: 26min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 06: HTTP hook proxy routing and TLS Summary

HTTP hooks use Node's proxy rules and keep the destination name through TLS. An abort closes a pending proxy tunnel before the proxy replies.

## Task Commits

1. `15a857fe` applies the literal refusal only to direct connections. A disconnected request uses the same host, port and exclusions as the real agent. Its connection factory cannot open a socket. Node rewrites the path only for a proxy. Invalid proxy settings fail without a direct retry.
2. `cc6d10ca` preserves TLS identity across a Host override, hides the proxy URL and status text on failed CONNECT, and cancels the tunnel socket. It also destroys a response when it exceeds the text limit.

## Verification

- Both commits passed `npm run check:commit` and all applicable commit hooks. The first commit attempt caught a lint error in the default port expression. The corrected code preserves Node's treatment of port zero.
- On Node 26.15.1 the isolated owner tests, direct coverage, type checking and Fallow exited 0 for both tasks. The tracer passed again at `15a857fe`. The pair reached 100% line, function and branch coverage.
- All 43 final owner cases passed on Node 22.22.2 and 26.15.1. The tests used injected DNS and ephemeral loopback listeners. The proxy never forwarded traffic outside the fixture. OpenSSL generated a fresh local certificate for each TLS case. A separate Node process loaded it through `NODE_EXTRA_CA_CERTS`.
- The cases cover proxy precedence, localhost and loopback forms, exclusions by port and name, mixed DNS answers, redirects and a failed proxy. They check Basic authentication, exact UTF-8 bytes and default headers. The trusted listener rejects the wrong name. The direct and CONNECT listeners receive the original TLS name.
- Cancellation tests cover pending lookup and CONNECT, an answer racing a timeout and a partial body with a late error. A split UTF-8 character fits at the text boundary and fails one unit below it.

## TDD evidence

The classifier returned `RED_EVIDENCE_OK` for the literal routing case and the focused proxy error and Host override cases. The first combined tunnel run timed out on the pending CONNECT test. The focused failure exposed the proxy URL and status text. The Host override case failed with `ERR_TLS_CERT_ALTNAME_INVALID` for a trusted URL. The literal case failed before the proxy received the expected absolute URL. Local TAP records remain in the ignored `.gsd/tdd-evidence/11-06/` directory.

## Deviations from Plan

The project requires passing owner tests in each commit. The failing cases stayed in local evidence until their fixes could ship alongside them. A local test on both Node versions showed that a socket block list alone missed HTTPS. The disconnected route check lets Node apply exclusions for both protocols without duplicating its parser.

## Pending maintainer review

D-RG11-01 through D-RG11-06 await maintainer review. The user's configured proxy can resolve and reach a target without a local address check under T-11-20. Node 24 was unavailable locally. The requirement gate leaves HTYP-03 and HTYP-04 open for sibling plans. The orchestrator owns shared progress records and the combined-tree checks.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The adapter, its paired tests and this summary exist. Both task commits are ancestors of HEAD.
