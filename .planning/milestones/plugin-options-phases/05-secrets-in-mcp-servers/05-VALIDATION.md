---
phase: "5"
slug: "secrets-in-mcp-servers"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-27"
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, integration), cucumber-js (behavior) |
| **Config file** | `package.json` scripts; the cucumber profiles `adapter` and `builtin` |
| **Quick run command** | `node --test test/<path>.test.ts`; `npx cucumber-js --profile adapter --name '<title>'` |
| **Full suite command** | `npm run check:merge` after a merge; `npm run check` at the end of the phase |
| **Estimated runtime** | 15 to 30 seconds for one feature file |

## Sampling Rate

- **After every task commit:** the paired unit tests and the focused scenarios. The commit hook runs `npm run check:commit`.
- **After every plan wave:** `npm run check:merge`
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** 60 seconds for a focused run

## Per-Requirement Verification Map

The task IDs follow from the plans. Each plan writes its scenario first and sees it fail.

| Requirement | Behavior | Test Type | Automated Command |
|-------------|----------|-----------|-------------------|
| OPTSEC-01 | a server with a secret in `env`, `headers`, `args`, `url`, or `command` connects with the saved secret, and the first turn knows it, also with an empty adapter cache | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/mcp-server/secrets.feature` |
| OPTSEC-01 | the installed adapter runs the command text, and registers, refuses, and retries as expected | integration | `node --test test/integration/mcp-adapter-entry-conformance.test.ts test/integration/mcp-runtime-register-conformance.test.ts` |
| OPTSEC-01 | the packed program prints the value with plain Node | e2e | `node --test test/e2e/packaged-extension.test.ts` |
| OPTSEC-02 | bash, a hook of another plugin, and another server do not have the secret, and only the secrets file holds it | cucumber | `npm run test:cucumber:profile -- --profile adapter features/mcp-server/secrets.feature` |
| OPTSEC-03 | under Pi's built-in MCP, a server gets the secret in every field | cucumber | `npm run test:cucumber:profile -- --profile builtin features/mcp-server/secrets.feature` |
| OPTSEC-04 | the commands treat such a server like the others; hooks, tool limits, and agents work or report | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/mcp-server/secrets.feature features/mcp-server/agent-grants.feature` |
| OPTST-04 | an error text of a server shows `[secret]` in the session file and to the model | cucumber, unit | `npm run test:cucumber:profile -- --profile adapter features/mcp-server/secrets.feature` |

## Wave 0 Requirements

See `05-RESEARCH.md`, "Wave 0 gaps": two stub servers and `test/integration/mcp-runtime-register-conformance.test.ts` with a probe extension. The plan that needs one makes it first.

## Manual-Only Verifications

All phase behaviors have automated verification.

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] No watch-mode flags
- [x] Feedback latency < 60s for focused runs
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-28. `npm run check` passed on `dedd465d`, with the behavioral suite under both profiles (4,031 and 337 scenarios) and 548 source-test pairs.

## Validation Audit 2026-12-28

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
