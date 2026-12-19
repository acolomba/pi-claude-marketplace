---
phase: "8"
slug: "typed-command-refusal"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-19"
---

# Phase 8 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture, integration), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile <adapter or builtin> --format-options '{"colorsEnabled":false}' --name '^<title>$'`, read as passed only when it prints the line `1 scenario (1 passed)` |
| **Scenarios of a few features** | `npm run test:cucumber:profile -- --profile <adapter or builtin> <feature paths>` |
| **Feature lint** | `npm run check:features` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | one unit test file: under 30 seconds; one scenario: seconds once Pi's compile cache is warm, ten seconds or more cold; a profile run over three to six features: a few minutes; `npm run check`: about 25 minutes on a quiet machine |

---

## Sampling Rate

- **After every task commit:** the task's `<verify>`: the owner test of each changed source file with the quick run command, then its direct coverage; for a task with scenarios, each new scenario by its anchored title
- **After every plan wave:** `npm run check` on the combined tree (the orchestrator runs it; a task never does)
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** about 30 seconds for a task whose `<verify>` runs unit tests only; a task with scenarios takes minutes

---

## Per-Task Verification Map

Each row below is one behavior that a task must prove. A Task ID is `<plan>-T<task number>`; each task's `<verify>` holds its exact commands, and each plan runs in its own wave, in sequence. "unit" means `node:test` cases only; "unit + cucumber" names the scenarios, and the unit tests of the same row follow "Unit:".

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| (the planner fills this map from the plans) | | | FMRUN-07 | | | | | | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Behaviors with no scenario

Each behavior below has unit tests only. The reason is either a limit of Pi or of the harness, a scenario of this phase that already runs the same user-visible path, or an item of the probe's "Not verified" list.

| Behavior | Task | Why no scenario | Unit tests |
|----------|------|-----------------|------------|
| (the planner fills this list) | | | |

---

## Wave 0 Requirements

No task installs a framework. Each item lands with the task that first needs it, in the same commit as its consumer. The research (`08-RESEARCH.md`, "Wave 0 Gaps") names these:

- [ ] `test/domain/user-invocable.test.ts`: the value table of D-RG8-03, each row parsed from YAML text by Pi's `parseFrontmatter`
- [ ] `test/edge/typed-refusal.test.ts`: input from an extension, a line that is not refused, a refused line (the message and `handled`), a resolver that throws, the renderer's registration
- [ ] A step that reads the refusal message of a turn that calls no model
- [ ] A `When` step for a line that is typed while a run is open and that Pi answers as handled
- [ ] `features/skill/typed-refusal.feature` and `features/slash-command/typed-refusal.feature`

---

## Manual-Only Verifications

None planned.

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| (none) | | | |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s for unit-only tasks
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
