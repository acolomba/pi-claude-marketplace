---
phase: "4"
slug: "subagent-hooks"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-15"
---

# Phase 4 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile <adapter or builtin> --name '<title>'` |
| **Feature lint** | `npm run check:features` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | quick: under 30 seconds; full: about 15 minutes on a quiet machine (runs of 2026-12-15) |

---

## Sampling Rate

- **After every task commit:** the owner test of each changed source file with the quick run command, then its direct coverage; for a cucumber task, the one scenario by `--name`
- **After every plan wave:** `npm run check` on the combined tree
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** 30 seconds for a task commit

---

## Per-Task Verification Map

The planner assigns the task IDs. Each row below is one behavior that a task must prove; the plans map their tasks to these rows.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 04-01-T1, 04-01-T2, 04-01-T3, 04-06-T2 | 04-01, 04-06 | 1, 6 | HMAT-01 | — | N/A | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/tool-input.test.ts` and the payload tests (the input and response tables; a field with no source is absent, never null); `features/plugin/subagent-child.feature` (a real foreground call reads `Agent`, with its input and response) | ❌ W0 | ⬜ pending |
| 04-01-T1, 04-01-T4 | 04-01 | 1 | HMAT-01 | T-04-01, T-04-04 | Another extension cannot take the name `Agent`, and an allowlist cannot switch off the guard of a single call | unit + cucumber or integration | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/mcp-tool-view.test.ts` (ruling R1: the package name, the inline path, an unreadable path); a scenario with a foreign `subagent` tool; a single call under an allowlist that leaves `subagent_launch` out | ❌ W0 | ⬜ pending |
| 04-02-T1, 04-02-T2 | 04-02 | 2 | HMAT-02 | — | N/A | unit + cucumber | the `matcher`, `partition`, `dispatch`, and `if-field` tests (every row of the probe, section 2); a scenario with a `Task` matcher and one with `if: "Agent(x)"` | ❌ W0 | ⬜ pending |
| 04-01-T1, 04-07-T1 | 04-01, 04-07 | 1, 7 | HMAT-03 | T-04-02, T-04-30, T-04-43 | No spelling of a one-child call gets past an `Agent` guard, and no workflow, `tasks`, or `chain` child does while the allowlist, if any, lists `subagent_launch` | unit + cucumber | the classifier test (`"null"`, `workflow: "false"`, `options.script`, a management call, `tasks`, `chain`); a scenario where a hook on `Agent` blocks a workflow child under an allowlist that lists `subagent` and `subagent_launch`; one where it blocks a `tasks` child and a `chain` child with workflow scripts disabled (an allowlist without `subagent_launch` is the accepted gap SAGAP-07) | ❌ W0 | ⬜ pending |
| 04-04-T1, 04-06-T1 | 04-04, 04-06 | 4, 6 | HEVT-05 | — | N/A | unit + cucumber | a real background child whose first request holds the start context; a foreground child whose start hook runs before its stop hook | ❌ W0 | ⬜ pending |
| 04-05-T1 | 04-05 | 5 | HEVT-06 | — | N/A | unit + cucumber | `test/bridges/hooks/settle.test.ts` (block, exit 2, context, `continue: false`, the cap, `stop_hook_active`); a real background child that goes on after a block | ❌ W0 | ⬜ pending |
| 04-05-T2, 04-06-T1, 04-06-T3, 04-08-T1, 04-08-T2 | 04-05, 04-06, 04-08 | 5, 6, 8 | HEVT-07 | T-04-25, T-04-35, T-04-44 | Overlapping updates, a reload, or two children at once give no second event | unit + cucumber | the observer test (overlapping updates, a header that cannot be read yet, an aborted call, a workflow child in a runner, an in-process workflow child whose result entry shows an error and runs `StopFailure` and not `SubagentStop`); counts in each real-child scenario; `StopFailure` for a failed child in each lane | ❌ W0 | ⬜ pending |
| 04-03-T2, 04-04-T1 | 04-03, 04-04 | 3, 4 | HEVT-08 | — | N/A | unit + cucumber | the `entryFires` and matcher tests (`demo:runner` matches, `runner` does not); the `agent_type` column of the scenarios | ❌ W0 | ⬜ pending |
| 04-03-T1 | 04-03 | 3 | HEVT-05, HEVT-06 | T-04-14 | A new event cannot compile and then never fire | unit + architecture | the tests of each admission table, `hooks-translators`, and `hooks-lifecycle` | ❌ W0 | ⬜ pending |
| 04-09-T1, 04-09-T2, 04-10-T1, 04-10-T2 | 04-09, 04-10 | 9, 10 | HMAT-01, HMAT-02 | T-04-37, T-04-45 | No row hides that a plugin's hooks need pi-subagents | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/pi-subagents-need.test.ts` (a hook on either event and a matcher of only `Agent` and `Task` count; `Agent\|Bash` does not); `{requires pi-subagents}` scenarios on install, list, info, enable, and reinstall; the zero-count gates on the agents-only rule across the orchestrators | ❌ W0 | ⬜ pending |
| 04-11-T1, 04-11-T3 | 04-11 | 11 | HMAT-03, HEVT-07 | T-04-40, T-04-41 | No document claims a guard where none runs | grep + markdown lint | the gates of 04-11 (seven distinct SAGAP ids, `subagent_launch`, and D-RG4-02 in `docs/hooks-compatibility.md`; no old claim; seven SAGAP entries in BACKLOG; no machine path in the evidence file); `pre-commit run mdformat` and `markdownlint-cli2` on the changed documents | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

No task installs a framework. The files below do not exist yet, and each lands with the task that needs it, in the same commit as its consumer (the commit hook runs direct coverage and dead-code checks on staged pairs).

- [ ] The pair of the `Agent` call classifier, and of the module that proves the tool's source
- [ ] The pairs of the two payload translators (file and export names are pinned by `test/architecture/hooks-translators.test.ts`)
- [ ] The pair of the foreground observer, and of `platform/subagent-bus.ts`
- [ ] Harness, `features/lib/real-subagent-child.ts`: every user text of each request, a scripted step chosen by the task's marker, an HTTP 400 answer, a workflow launch, and hook rows for each scenario
- [ ] Harness: an extension that registers a foreign `subagent` tool
- [ ] Harness: the profile-Pi step that disables pi-subagents' workflow scripts, so a top-level `tasks` or `chain` runs
- [ ] The pair of the `pi-subagents-need` predicate

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
