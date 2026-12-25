---
phase: 11-http-hooks
plan: "12"
subsystem: hooks
tags: [http, info, skills, reinstall]
requires:
  - phase: 11-11
    provides: HTTP hook admission and local request fixtures
provides:
  - One host-only note for admitted plugin and skill HTTP hooks
  - Read-only status checks and recovery from an earlier partial install
affects: [11-16]
tech-stack:
  added: []
  patterns: [Transient skill host list, record-backed status, loopback request assertions]
key-files:
  created:
    - features/hook/http-info.feature
  modified:
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/plugin-resolver.test.ts
    - test/domain/resolver-types.test.ts
    - test/domain/skill-hooks-resolution.test.ts
    - test/orchestrators/plugin/info.test.ts
key-decisions:
  - "D-RG11-04 uses URL.host and the existing info ordering for a single escaped note."
  - "D-RG10-05 keeps admitted skill hooks out of the plugin hook inventory."
  - "D-RG11-06 leaves earlier partial installs unchanged until update or reinstall."
requirements-completed: [HTYP-03, HTYP-04]
coverage:
  - id: D1
    description: Info shows unique hosts for eligible plugin and skill hooks without URL secrets.
    requirement: HTYP-04
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/info.test.ts
        status: pass
      - kind: e2e
        ref: features/hook/http-info.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Reinstall stages the missing hook and a matching tool call sends one POST.
    requirement: HTYP-03
    verification:
      - kind: e2e
        ref: features/hook/http-info.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 8964
  tasks: 3
  commits: 3
plan_head_before: e7d14f27a65d9b99f20e62dcb0cd0a9b65e463c9
plan_head_after: 966cb66784e4b466b5c80d477ef33079e461c301
duration: 27min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 12: HTTP hook destinations in plugin info Summary

Info lists each HTTP host and non-default port once, before or after installation. It reads local files and keeps the installed status and component inventory from the record.

## Task Commits

1. `026937b9` extracted normalized HTTP and HTTPS hosts from composed plugin hooks and added the note after the existing warnings.
2. `432b87fd` collected distinct skill hosts from the existing discovery and parsing pass. No skill hook enters the plugin hook groups.
3. `966cb667` forwarded the transient field, combined both lists and verified recovery through reinstall.

## Verification

Node v26.15.1 used cached dependencies, isolated homes and local fixtures. All three commits passed the scoped fixers, Fallow audit against `e7d14f27` and `npm run check:commit`. All planned checks exited 0 on the passing runs.

- The first task passed 411 owner tests. The tracer repeated the owner, coverage, feature and adapter checks after commit. Both scenarios passed all 25 steps.
- The second task passed 14 Node test entries, including the type-only module. The type checks cover both materializable arms and reject handler objects.
- The third task passed 611 owner tests. Direct coverage reached 100% of lines, branches and functions in all five source pairs across the tasks. Type checking, Fallow and `npm run check:features` passed.
- Adapter and builtin each ran four scenarios and passed all 64 steps. The builtin run used an ignored copy of its profile without the MCP tag filter. The recorded installation remained partial after reload. Bash returned the expected output without a request. After reinstall and reload, the same call sent one POST to the loopback server and the hook denied it.
- All 82 catalog contract, parser and wire tests passed. They verified 354 states and 65,923 UTF-8 bytes. No catalog pins changed.
- Bare info created no transport context. The cold clone test detected no clone. The earlier partial installation tests compared state bytes before and after each read.

## RED evidence

GSD accepted the following intended assertion failures as `RED_EVIDENCE_OK`. The owner runs used TAP with isolated homes and `--test-isolation=none` because the first default TAP report exposed only a file-level failure. Cucumber supplied JUnit reports.

- “Info names the HTTP hosts before installation” and “Info keeps HTTP hosts visible after installation” each showed the SessionStart mismatch alone. The expected sorted ports were absent. A partial record also lacked the current host note.
- Skill discovery omitted both eligible hosts. The passing result excluded the fork, shadowed duplicate, malformed declaration and SessionStart event while retaining the plugin hooks and consent flags.
- “Info includes a skill's HTTP host only once” showed only the plugin port. The partial skill case retained the dropped event and missed its host. A locally cached, partially available Git source also lacked the host note.
- “Reinstall activates an HTTP hook missing from an earlier partial installation” failed on the missing POST when a temporary Read matcher excluded Bash. Restoring Bash made the request and denial assertions pass.

## Deviations from Plan

The repository requires passing commit hooks. Each task committed tests and implementation together after the recorded failures. The first commit attempt caught an inline sort with no comparator. The corrected sort uses the existing component comparator and passed.

The cached Git path normally omits advisories when the source resolves partially available. It now adds only the host note in that case. Cold and unavailable sources keep the existing fallback.

## Pending Review

The maintainer's review of D-RG11-04 and D-RG11-06 remains open. The orchestrator owns shared planning updates and the combined-tree `npm run check` gate.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 11 planned files and the summary exist. All three task commits are ancestors of HEAD. `git diff --check e7d14f27 HEAD` passed.
