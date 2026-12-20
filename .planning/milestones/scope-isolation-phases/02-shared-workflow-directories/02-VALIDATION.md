---
phase: "2"
slug: "shared-workflow-directories"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-18"
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, integration) + `@cucumber/cucumber` (profiles `adapter`, `builtin`) |
| **Config file** | `package.json` scripts; `cucumber.json`; `scripts/isolated-pi-home.mjs` |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | ~75 seconds per owner test set; full check ~20-40 minutes |

---

## Sampling Rate

- **After every task commit:** the pre-commit hook runs `npm run check:commit`; while editing, the owner test, `npm run test:coverage:direct -- <path>`, and for a feature file `npx cucumber-js --profile adapter --name '<title>'` plus the `builtin` profile
- **After every plan wave:** `npm run check`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 120 seconds

---

## Per-Task Verification Map

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| WISO-01 | relation: same path, missing `saved/`, linked `.pi`, linked `.pi/workflows`, dangling link → uncertain, distinct with the variable set | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/workflow-dirs.test.ts` | ✅ | ✅ green |
| WISO-01 | project install / enable / update / reinstall / apply of a workflow plugin at home refused, bytes and both records unchanged; skills-only plugin still installs | cucumber | `npm run test:cucumber:profile -- --profile adapter features/workflow/shared-folder.feature` | ✅ | ✅ green |
| WISO-01 | gate in `runInstallLedgerBody` and `assertNamesFree`, recheck under lock | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/install-outcome.test.ts test/orchestrators/plugin/update-swap.test.ts` | ✅ | ✅ green |
| WISO-02 | occupied name refused in both scopes and orders, with `--partial`; holder named; no path in row | cucumber + unit | `features/workflow/shared-folder-ownership.feature`; `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/workflows/stage.test.ts` | ✅ | ✅ green |
| WISO-02 | publish: `EEXIST` keeps the existing file; fallback where hard links are unsupported; rollback unlinks only its own inode | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/workflows/publish.test.ts` | ✅ | ✅ green |
| WISO-03 | user plugin disabled, project record places the name, enable refused whole | cucumber | `features/workflow/shared-folder-ownership.feature` | ✅ | ✅ green |
| WISO-04 | update / rollback / uninstall / reset with seeded double claims keep the bytes and the other record | cucumber + unit | `features/workflow/shared-folder-{ownership,reset,unreadable-record}.feature`; `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/workflows/unstage.test.ts test/orchestrators/reset/sweep.test.ts test/orchestrators/marketplace/shared.test.ts` | ✅ | ✅ green |
| WISO-04 | competing writers (user install vs project uninstall of one name): a user claim always means user bytes | integration | `npm run test:integration -- test/integration/workflow-shared-folder-race.test.ts` | ✅ | ✅ green |
| WISO-05 | load warning once when a project record has workflows in the shared folder; none otherwise; info note; no path and no `PI_CODING_AGENT_DIR` in the text | cucumber + unit | `features/workflow/shared-folder.feature`; `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reconcile/load.test.ts test/orchestrators/plugin/info.test.ts` | ✅ | ✅ green |
| WISO-05 | engine discovery from a second project folder sees the user workflow and not a refused project workflow | cucumber | `features/workflow/shared-folder.feature` | ✅ | ✅ green |
| WISO-06 | distinct folders: same-name user and project workflows install, update and uninstall independently; engine order holds | cucumber | `features/workflow/storage.feature` | ✅ | ✅ green |
| all | new reasons and kind end to end | unit + architecture | `test/shared/notification-*.test.ts`, `test/architecture/catalog-uat/*.test.ts`, `test/architecture/json-output-docs.test.ts`, `test/architecture/wire-schema.test.ts` | ✅ | ✅ green |
| harness | sandbox flag leaves `PI_CODING_AGENT_DIR` out; still refuses outside tmp | architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/pi-rpc-sandbox.test.ts` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

Every cucumber scenario must fail on the tree before the change.

---

## Wave 0 Requirements

- [x] `test/persistence/workflow-dirs.test.ts` (relation)
- [x] `test/orchestrators/workflow-claims.test.ts` (claims read, unreadable; a disabled record claims no name)
- [x] `test/bridges/workflows/publish.test.ts` (link, EEXIST, fallback, rollback by unlink)
- [x] Harness flag in `features/lib/pi-rpc.ts` + `features/support/world.ts` + its architecture test
- [x] Seeding steps for a project record that claims a workflow in the shared folder
- [x] `features/workflow/shared-folder.feature`
- [x] `test/integration/workflow-shared-folder-race.test.ts` + child script

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| No-replace publish on a filesystem without hard links (FAT/exFAT, some network mounts) | WISO-02 | No such filesystem in CI or locally | Mount one as the workflow home, install the same name from both scopes, confirm the existing file survives |
| Hard-link refusal on Android/Termux (EACCES) and AFS (EXDEV) | WISO-02 | No such host; the unit tests inject the errors | Install, update and uninstall a plugin with a workflow there; a second install of a taken name must still refuse |
| Names and folders that differ only in letter case, on macOS or Windows | WISO-01, WISO-02 | No case-insensitive host | Install a workflow whose name differs from a saved file in case only; the install must refuse |
| A Pi of an earlier release racing this one on the shared folder | WISO-04 | Needs two releases running at once | Documented as a known limit |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 120s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-19

## Validation Audit 2026-12-19

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |

Evidence: `npm run check` exit 0 on 68495726 (2779 adapter and 249 builtin scenarios), which runs every command of the map.
