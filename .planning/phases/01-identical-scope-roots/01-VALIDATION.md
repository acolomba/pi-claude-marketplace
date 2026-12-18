---
phase: "1"
slug: "identical-scope-roots"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-18"
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, integration) + `@cucumber/cucumber` (behavioral, `adapter` and `builtin` profiles) |
| **Config file** | `package.json` scripts; `cucumber.json`; `scripts/isolated-pi-home.mjs` |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | ~75 seconds static + unit; full `npm run check` several minutes |

---

## Sampling Rate

- **After every task commit:** the pre-commit hook runs `npm run check:commit`; while editing, the owner test, `npm run test:coverage:direct -- <path>`, and for a feature file both cucumber profiles on that file.
- **After every plan wave:** `npm run check` on the combined tree.
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

The planner fills task IDs. Requirement coverage, from `01-RESEARCH.md` "Validation Architecture":

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| ISO-01 | directory identity (same dev+ino, same canonical missing path, nested home roots distinct) | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/platform/directory-identity.test.ts` | ✅ | ✅ green |
| ISO-01 | scope relation (direct, link, linked parent, dangling) | unit | `... --test test/persistence/scope-roots.test.ts` | ✅ | ✅ green |
| ISO-01 | read commands show a shared install once under `user` + one warning | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/shared-scope-roots.feature` | ✅ | ✅ green |
| ISO-02 | symlink alias, linked parent, dangling link refuse; files unchanged | cucumber | `features/plugin/scope-roots.feature` | ✅ | ✅ green |
| ISO-02 | harness keeps the agent-dir spelling, still refuses outside tmp | architecture | `... --test test/architecture/pi-rpc-sandbox.test.ts` | ✅ | ✅ green |
| ISO-03 | every writing route refuses and changes nothing (skills-only plugin included) | cucumber + unit | feature file; `... --test test/edge/scope-roots-gate.test.ts` | ✅ | ✅ green |
| ISO-04 | load warns once, skips project, runs no writer (trusted and untrusted) | cucumber + unit | feature file; `test/orchestrators/reconcile/load.test.ts`, `background-pass.test.ts`, `agent-grants-step.test.ts`, `option-withhold.test.ts` | ✅ | ✅ green |
| ISO-05 | scoped and unscoped reset refuse while shared; retry after separating works; old generation reports overlap first | cucumber + unit | feature file; `test/orchestrators/reset/sweep.test.ts` | ✅ | ✅ green |
| ISO-06 | distinct roots at home: two installs of a skills-only plugin managed independently | cucumber | feature file | ✅ | ✅ green |
| all | new notification kinds end to end | unit + architecture | `test/shared/notification-*.test.ts`, `test/architecture/catalog-uat/*.test.ts`, `test/architecture/json-output-docs.test.ts`, `test/architecture/wire-schema.test.ts` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

Every cucumber scenario must fail on the tree before the change.

---

## Wave 0 Requirements

- [x] `test/platform/directory-identity.test.ts`
- [x] `test/persistence/scope-roots.test.ts`
- [x] `test/orchestrators/scope-roots.test.ts`
- [x] `test/edge/scope-roots-gate.test.ts`
- [x] `test/architecture/pi-rpc-sandbox.test.ts`
- [x] Harness: `resolveRpcSandbox` spelling pass-through, world support for a scenario Pi with another agent directory
- [x] Steps for linking the project `.pi` to the agent directory, a linked parent, a dangling link
- [x] `features/plugin/shared-scope-roots.feature`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Identity on macOS/Windows (case folding, other filesystems) | ISO-01, ISO-02 | No such host in CI or locally | Run the identity unit tests on that host |
| Pi started with a dangling agent folder (linked parent missing) | ISO-02 | Needs a real Pi start, not the RPC harness | Start Pi with `PI_CODING_AGENT_DIR` under a link whose target does not exist yet; any write must refuse |
| Roots become shared between the two sweeps of one reset | ISO-05 | No harness step can act inside that window | Unit-tested in `test/orchestrators/reset/reset.test.ts`; manual race reproduction only |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 120s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-18

## Validation Audit 2026-12-18

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
