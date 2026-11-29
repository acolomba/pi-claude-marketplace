---
phase: "7"
slug: "submodules-and-marketplace-pins"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-11-29"
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. The requirement-to-test map is in `07-RESEARCH.md` "## Validation Architecture"; this file is the execution contract built from it.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, integration) and `@cucumber/cucumber` (behavioral, `adapter` and `builtin` profiles) |
| **Config file** | `package.json` scripts, `cucumber.json`, `.fallowrc.json`, `eslint.config.js` |
| **Quick run command** | one pair: `npm run test:coverage:direct -- <source path>`; one scenario: `PATH="$PWD/node_modules/.bin:/opt/pi-claude-marketplace/bin:$PATH" node scripts/cucumber.mjs --profile adapter <feature> --name '<title>'` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | ~20 minutes for `npm run check` in the sandbox |

---

## Sampling Rate

- **After every task commit:** the pre-commit hook's `npm run check:commit`, plus the owner test and the task's new scenarios under the adapter profile.
- **After every plan wave:** `npm run check` on the merged tree, plus the builtin profile.
- **Before `/gsd-verify-work`:** full suite green.
- **Max feedback latency:** one task's owner tests and scenarios, a few minutes.

---

## Per-Task Verification Map

Filled by the planner from the research map: each task names its owner test, its cucumber scenario, and the command. Every user-visible change has a scenario that fails without it (AGENTS.md).

| Requirement | Behavior | Test Type | Automated Command | File Exists |
|-------------|----------|-----------|-------------------|-------------|
| SG-SUB-01 | Plugin with submodules installs with them; warm cache fills offline; network fallback for an old mirror | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/submodules.feature` | ❌ W0 |
| SG-SUB-01 | `file://`, absolute-path, `ext::` submodule URLs refused (`{unsupported source}`), also with `GIT_ALLOW_PROTOCOL` naming `file`; nothing run or written outside the clone | cucumber | same | ❌ W0 |
| SG-SUB-01 | Commit check (mismatch, symlink, untracked), containment, local-then-network fill | unit | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts` and the submodule-check pair | ✅ / ❌ W0 |
| SG-SUB-01 | Operand rules, `GIT_ALLOW_PROTOCOL` conversion, lazy-fetch scoping | unit | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/platform/git-process.ts` | ✅ |
| SG-SUB-02 | Marketplace fetches only submodules holding plugin files; root-plugin all/none; symlink selection; update reselects; failure fails the add / keeps old checkout | cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/submodules.feature` | ❌ W0 |
| SG-SUB-02 | Every selection branch | unit (pure) | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/submodule-selection.ts` | ❌ W0 |
| SG-PIN-01 | SHA ref adds at the pinned commit; update with same SHA sends no request; changed SHA moves; uncontained SHA refused; reserved name refused with upstream's sentence | cucumber | `npm run test:cucumber:profile -- --profile adapter features/marketplace/commit-pins.feature` | ❌ W0 |
| SG-PIN-01 | Sequence, `for-each-ref` exit 129, `update-ref` failure, lazy-fetch read-tree | unit | the commit-pin clone pair and `clone-swap.ts` pair | ❌ W0 / ✅ |
| all | NETWORK_SEAMS, hermetic-environment and credential-leak targets | architecture | `npm run test:unpaired` | ✅ (to update) |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `features/lib/` submodule fixture writer (gitlinks via `update-index --cacheinfo`, relative `../<repo>.git` URLs, planted `file://`, absolute-path, `ext::` marker and missing-commit variants), through the hermetic `runGit`.
- [ ] `uploadpack.allowFilter=true` on the HTTPS git host stand-in so the SHA path exercises lazy fetch.
- [ ] Step modules for the three new features, and a `GIT_ALLOW_PROTOCOL` environment step in `git-host.steps.ts`.
- [ ] New source-test pairs: `domain/submodule-selection`, the submodule commit check, the marketplace submodule step, the commit-pin clone.
- [ ] New `GitOps` members in `test/platform/git-ops-fake.ts`, `git-ops-contract.ts`, `system-git-ops.ts`.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| SHA marketplace path against GitHub's filtering server | SG-PIN-01 | needs a real remote host | On the PR: add a marketplace with a SHA `ref` from github.com and confirm it ends at that commit |
| November 2026 submodule advisory fix versions in the README | SG-SUB-01 | advisory sites unreachable from the sandbox | Check the advisories and update the README note (open window) |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency within one task's tests
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
