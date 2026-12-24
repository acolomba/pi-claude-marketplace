---
phase: 11-http-hooks
plan: "01"
subsystem: hooks
tags: [http, network-policy, compatibility]
requires:
  - phase: 01
    provides: Hook type classification, dispatch and shared JSON result reader
provides:
  - Pending network policy D-RG11-01 through D-RG11-06
  - Sanitized Claude Code and Node observations with limits
affects: [11-http-hooks, HTYP-03, HTYP-04]
tech-stack:
  added: []
  patterns: [Policy before implementation, evidence separated from project decisions]
key-files:
  created: [docs/research/claude-http-hooks.md]
  modified: [.planning/PROJECT.md, AGENTS.md, .planning/REQUIREMENTS.md, .planning/ROADMAP.md]
key-decisions:
  - "D-RG11-01 and D-RG11-02 specify one eligible session POST and additive permissions from trusted scopes."
  - "D-RG11-03 and D-RG11-05 restrict Node requests and DNS to one module and distinguish direct from proxied destinations."
  - "D-RG11-04 and D-RG11-06 define response, display, install and recovery rules. All six decisions await maintainer review."
requirements-completed: [HTYP-03, HTYP-04]
actuals:
  tokens: 13368
  tasks: 2
  commits: 2
plan_head_before: d27178f4f2de434d2da4bd51ac69af89f36282c4
plan_head_after: 8cbedc4ecc99cf87a587f79a1cee0289e24832a1
duration: 6min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 01: HTTP hook policy and evidence Summary

The project and agent constraints now cite D-RG11-01 for a matching installed hook's session POST. The six decisions await maintainer review. The requirement IDs above identify this plan's contribution. Both requirements remain open for implementation and verification.

## Accomplishments

- The requirement and roadmap name `platform/http-hook-request.ts` for the sole new `no-network-modules` exemption, including DNS. The existing `fetch-chokepoint` restriction stays intact.
- The [research page](../../../docs/research/claude-http-hooks.md) separates Claude Code 2.1.348 observations from Node experiments, project decisions and unverified cases. It corrects the dot-segment interpretation and includes Notification in the 15-event inventory.
- Claude Code followed no redirect. A private literal passed where a name resolving to the same address failed. An empty URL list refused all requests. Loopback went direct. The proxy handled other selected requests and `NO_PROXY` exclusions went direct.

## Task Commits

1. `cd27bcf4` recorded the policy in `.planning/PROJECT.md`, `AGENTS.md`, `.planning/REQUIREMENTS.md` and `.planning/ROADMAP.md`.
2. `8cbedc4e` published the supplied measurements in `docs/research/claude-http-hooks.md`.

## Verification

Node v26.15.1 ran both plan assertions with exit 0. The tracer passed again after `cd27bcf4`. Both assertions and `git diff d27178f4..8cbedc4e --check` passed on the combined documentation. Each decision has a date, a pending review qualification and an evidence link.

Both scoped pre-commit runs passed after the research page's dash fixer and table formatting. Both commit hooks passed and found no inputs for `npm run check:commit`. The orchestrator owns the combined-tree `npm run check` gate. This plan made no executable changes and repeated no probes.

## Pending maintainer review

D-RG11-01 through D-RG11-06 and R1 through R9 await review. An absent URL list admits every URL through that filter. Trusted project lists can widen permissions. Requests can carry prompts, paths, tool data, explicit URL credentials and permitted header values. Private literals can pass. Only actual proxy routes bypass local destination checks. The probes did not establish how Claude Code handles a private DNS answer or link-local literal through a proxy.

Paths can reveal secrets in errors. The extension reports failures per event where applicable and omits the upstream client's user agent. It requires no installation prompt for supported HTTP hooks alone. Update or reinstall recovers omitted hooks after a partial install. Pi lacks managed settings (D-RG-02).

## Deviations from Plan

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next steps

The following plans implement and test the recorded rules. The policy alone enables no requests.

## Self-Check: PASSED

All five documents and this summary exist. Both task commits are ancestors of HEAD.
