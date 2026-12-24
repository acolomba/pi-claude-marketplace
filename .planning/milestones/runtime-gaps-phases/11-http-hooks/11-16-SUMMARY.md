---
phase: 11-http-hooks
plan: "16"
subsystem: hooks
tags: [http, compatibility, documentation, network]
requires:
  - phase: 11-12
    provides: Host inventory and reinstall scenarios
  - phase: 11-13
    provides: URL and header policy checks
  - phase: 11-14
    provides: Response and deadline scenarios
  - phase: 11-15
    provides: Session and trust checks
provides:
  - HTTP hook setup, disclosure, refusal and upgrade guidance
  - Architecture maps and the verified Pi stop limitation
affects: [16, release-notes]
tech-stack:
  added: []
  patterns: [Local evidence, per-dispatch policy, guarded Node requests]
key-files:
  created: []
  modified:
    - docs/hooks-compatibility.md
    - docs/env-vars.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/codebase/STACK.md
key-decisions:
  - "Record the PreToolUse stop limitation in D-RG11-04 and retain pending review on all six decisions."
  - "Hold one release detail for the consolidated entry until the pull request has a number."
requirements-completed: [HTYP-03, HTYP-04]
actuals:
  tokens: 26301
  tasks: 2
  commits: 2
plan_head_before: f70e7b704f6b6c604456f2463e94758fdd608cb5
plan_head_after: 34a21ff2f6017324feb1df9d07aac693e435f0df
duration: 8min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 16: HTTP hook compatibility and evidence Summary

The [hook reference](../../../docs/hooks-compatibility.md#http-hooks) follows a local Bash guard from installation through denial. The [environment reference](../../../docs/env-vars.md#http-hook-headers) covers header permissions, proxies and trust. The architecture maps distinguish hook requests from catalog downloads.

## Task commits

1. `9b932708` documents configuration, exposure, events, replies and recovery in the two public references.
2. `34a21ff2` records the Pi stop limitation in D-RG11-04 and updates the architecture, stack and integration maps.

## Policy and measurements

`cd27bcf4` amended NFR-5 under D-RG11-01 before the first HTTP adapter in `ffd0de46` and installed dispatch in `4df60343`. `8cbedc4e` published the [Claude Code 2.1.348 probe](../../../docs/research/claude-http-hooks.md). Its four wire findings were as follows.

- Redirects 301, 302, 303, 307 and 308 produced errors. No second request reached the listener.
- A private IP literal passed where a name resolving to the same address failed. One restricted answer blocked the whole result. Loopback passed.
- Omitting the URL list allowed every destination through that filter. An empty list refused all.
- The proxy saw selected destinations. Localhost, loopback and `NO_PROXY` matches went direct. The probe did not establish that a proxy reached a blocked destination.

Of 15 admitted events, 14 accept plugin HTTP hooks. `SessionStart` reports a mismatch. Skills exclude three more events, `Notification`, `SubagentStart` and `SubagentStop`. The probe measured six events including `SessionStart`. The other nine use the bridge's event rules without a claim of measured HTTP parity.

## Requirement evidence

The IDs in the frontmatter identify this plan's contribution. The coordinator owns final state 1 verification and shared progress. The negative controls and passing results below come from the linked local records.

| Requirement and decision | Failing observation or control | Passing evidence |
| --- | --- | --- |
| HTYP-03, D-RG11-04 | Before activation, the HTTP-only install failed. Ignoring `async` declarations let both Bash calls run. | [11-11](11-11-SUMMARY.md), `4df60343` and `1df55fe7`. “An installed HTTP hook denies a Bash call” checked one POST and an absent marker. |
| HTYP-03, D-RG11-04 | Missing headers, late denial and a nonblocking 500 each failed an owner assertion. Changing replies broke tool, notice and model expectations. | [11-10](11-10-SUMMARY.md), `a228b0ce`, 412 tests. [11-14](11-14-SUMMARY.md), `a7dfd070`, 54 scenarios per focused profile including 12 MiB of saved context, status failures, timeout and Stop feedback. |
| HTYP-04, D-RG11-01 | Allowing HTTP at shutdown without a turn added a POST. Bypassing the child URL list let a forbidden request through. | [11-05](11-05-SUMMARY.md) and [11-15](11-15-SUMMARY.md), `bbe8d6f8`. “A plugin command stays offline through process exit” and “The HTTP allowlist applies in an unattended child” passed among 13 scenarios per focused profile. |
| Both, D-RG11-02, D-RG11-03 and D-RG11-05 | Reversing the URL match changed refusals. Changing the metadata message failed the exact notice assertion. | [11-13](11-13-SUMMARY.md), `972785f7`, 21 scenarios per focused profile. [11-06](11-06-SUMMARY.md), `cc6d10ca`, 43 transport tests on Node 22.22.2 and 26.15.1. Only `platform/http-hook-request.ts` gains the Node network import exemption. `fetch-chokepoint` stays unchanged. |
| Both, D-RG11-06 | Invalid URLs once installed with `--partial`. Removing the matching Bash rule lost the POST after reinstall. | [11-03](11-03-SUMMARY.md), `cea9a15f`. [11-12](11-12-SUMMARY.md), `966cb667`, four scenarios per focused profile and 82 catalog tests. “Reinstall activates an HTTP hook missing from an earlier partial installation” proved the repair. |

## Verification

- Node v26.15.1 ran both inline plan assertions and `git diff --check` with exit 0. The tracer passed again after `9b932708`. The three JSON examples parsed, the URL and variable lists matched the declaration, and the new local links resolved.
- Both scoped fixer runs passed after Markdown formatting. Both commit hooks passed. Neither task staged a build input, so neither hook ran `npm run check:commit`.
- Focused Cucumber runs used isolated homes and loopback. The focused builtin runs removed the MCP tag filter in temporary copies. The combined checks keep both standard profiles unchanged.
- At `d5152fe6`, the coordinator reported `npm run check` exit 0 on Node v26.15.1 for the combined implementation. Static checks, unpaired unit tests, integration, 3,015 adapter scenarios, 259 builtin scenarios and direct coverage for 469 records passed.
- The coordinator started a fresh `npm run check` on Node v26.15.1 at `9b932708` after the public documentation changed. Only planning Markdown differs from that reference at `34a21ff2`. The coordinator records the final gate and requirement disposition separately. The earlier result alone does not close this gate.

## Pending review

D-RG11-01 through D-RG11-06 and R1 through R9 await maintainer review. Default access can expose prompts and tool data. Trusted projects can add destinations. A proxy can bypass direct address checks. URL credentials supply Basic authentication, and failure paths can still disclose secrets. Pi has no managed settings layer.

Claude Code ran the tool and ended the turn on `PreToolUse` with `continue: false`. Pi 1.9.1 can request termination only for a blocked call. The [scenario](../../../features/hook/http-answers.feature#L97) checked one model call, no Bash marker and `PreToolUse:Bash hook stopped continuation: halt`. A batch terminates only when all results request it.

## Parent lines

No local pull request number was available. Keep this detail for the single consolidated entry.

- Plugins can now send session data to HTTP hooks. If you installed a plugin with `--partial` and skipped its HTTP hooks, update or reinstall it, then run `/reload`.

## Deviations from Plan

The coordinator added the D-RG11-04 clarification in `.planning/PROJECT.md` to the second task. It records the tested Pi limitation without changing runtime behavior.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All six changed files and this summary exist. All 15 cited commits are ancestors of HEAD. `git diff --check f70e7b70..34a21ff2` passed.
