---
phase: "5"
slug: "skill-effort-and-tool-limits"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-16"
---

# Phase 5 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture, integration), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile <adapter or builtin> --name '<title>'` |
| **Feature lint** | `npm run check:features` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | quick: under 30 seconds; full: about 17 minutes on a quiet machine |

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
| 05-01-T1, 05-01-T2, 05-01-T3 | 05-01 | 1 | FMRUN-01 | — | N/A | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/run-settings/run-record.test.ts` and `test/edge/run-settings.test.ts`; `features/skill/run-effort.feature` and `features/slash-command/run-effort.feature`: a typed skill and a typed command run at their effort, the next prompt runs at the session's level, and a level that the model lacks goes down | ✅ | ✅ green |
| 05-01-T1, 05-01-T2, 05-01-T3 | 05-01 | 1 | FMRUN-01 | T-05-01 | An effort that is no effort word changes nothing | unit + integration | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/run-settings.test.ts`; `test/integration/pi-ai-thinking-level-conformance.test.ts`, which compares the level rule with pi-ai | ✅ | ✅ green |
| 05-05-T1, 05-05-T2 | 05-05 | 5 | FMRUN-01 | T-05-21 | A `SKILL.md` elsewhere starts nothing | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/skill-invocation.test.ts`; the `run_plugin_command` scenario of `features/slash-command/run-effort.feature` and the model-read scenario of `features/skill/run-effort.feature` | ✅ | ✅ green |
| 05-03-T1, 05-03-T2, 05-03-T3, 05-04-T1, 05-04-T2, 05-04-T3, 05-05-T3 | 05-03, 05-04, 05-05 | 3, 4, 5 | FMRUN-02 | T-05-10 to T-05-15, T-05-20, T-05-22, T-05-33, T-05-35, T-05-36 | A hook rewrite, a hook `allow`, a stale bridge, or an error cannot let a limited call pass | unit + cucumber | the unit tests in `test/orchestrators/run-settings/` and `test/bridges/hooks/if-field/`; `features/skill/run-tool-limits.feature` and `features/slash-command/run-tool-limits.feature`: built-in tools, command and path rules with a hook rewrite, `Agent`, `Agent(<type>)`, `Skill(<name>)`, and `Workflow` | ✅ | ✅ green |
| 05-04-T1, 05-04-T2 | 05-04 | 4 | FMRUN-02 | T-05-17, T-05-18, T-05-19 | No spelling or proxy gets past an MCP limit, and a failed read of Pi's tools refuses the call | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/run-settings/mcp-limits.test.ts`; the MCP scenarios of `features/skill/run-tool-limits.feature`. Unit only: a direct call that Pi does not list passes, a failed read refuses | ✅ | ✅ green |
| 05-06-T1, 05-06-T2, 05-06-T3 | 05-06 | 6 | FMRUN-02 | T-05-24 to T-05-28, T-05-34, T-05-41 | A limit follows into a background child, and a child that cannot read it refuses every tool call | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/run-settings/child-limits.test.ts`; the background child scenarios of `features/skill/run-tool-limits.feature` and `features/plugin/subagent-child.feature`; `test/integration/pi-subagents-action-conformance.test.ts` | ✅ | ✅ green |
| 05-01-T1, 05-02-T1, 05-02-T2, 05-02-T3 | 05-01, 05-02 | 1, 2 | FMRUN-03 | T-05-04, T-05-05, T-05-06, T-05-08 | Every end gives the session its settings back | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/run-settings/run-record.test.ts`; `features/skill/run-effort.feature`: finished, Escape, failed, killed and resumed, a model switch, a queued message, a compaction, the user's own change; `features/skill/run-tool-limits.feature`: two skills and Escape, a new session | ✅ | ✅ green |
| 05-07-T1, 05-07-T2 | 05-07 | 7 | FMRUN-08 (part) | T-05-31 | An effort value shows its hidden characters | unit + cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/invocation-frontmatter.test.ts`; `features/skill/frontmatter.feature` and `features/slash-command/frontmatter.feature`: install names neither field as dropped, and names an effort value that does not apply | ✅ | ✅ green |
| 05-08-T1, 05-08-T2 | 05-08 | 8 | FMRUN-01, FMRUN-02, FMRUN-03 | T-05-32 | No document holds a machine path | grep + markdown lint | the gates of 05-08 and `pre-commit run --files` on the documents | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

No task installs a framework. The files below did not exist at the start, and each landed with the task that needs it, in the same commit as its consumer (the commit hook runs direct coverage and dead-code checks on staged pairs).

- [x] Harness: the scripted model logs the thinking level of each call, with a step that states it
- [x] The pairs of the run record, the limit rules, the level rule, and the tool list module
- [x] The integration test of the level rule against pi-ai
- [x] The feature files or scenarios for run settings

---

## Manual-Only Verifications

None. These behaviors have unit tests and no scenario: the `Edit(path)` and `PowerShell(...)` rules, the full table of proxy calls, the refusal when the inherited limits are too large, a failed source proof, and the run settings of a command after Escape, a failure, or a kill, which share the skill's code. `docs/skills-commands-compatibility.md` lists them under "Not proven by a scenario". A read of `SKILL.md` through a link or with another letter case has no test, because it depends on the file system.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s for a unit run (a scenario takes about 20 to 40 seconds)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-17 by an autonomous run

---

## Validation Audit 2026-12-17

| Metric | Count |
|--------|-------|
| Gaps found | 7 |
| Resolved | 6 |
| Escalated | 0 |

No requirement had no test. The gaps were behaviors that a user can see and that only unit tests proved, and two unit cases that could not fail. The commits `0932299e` and `608088df` close them: the limits of a command, a compaction in a run, two skills and Escape, a new session in a run, and a write under a path rule. Each new case failed when its source line was broken, except the new session: Pi stops the run and gives the new session its level itself, so that scenario proves the behavior and does not guard our code. The seventh gap, a read of `SKILL.md` through a link, stays in the list above.
