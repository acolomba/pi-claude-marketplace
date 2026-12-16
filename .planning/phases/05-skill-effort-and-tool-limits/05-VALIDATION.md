---
phase: "5"
slug: "skill-effort-and-tool-limits"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| 05-01-T1, 05-01-T2, 05-01-T3 | 05-01 | 1 | FMRUN-01 | — | N/A | unit + cucumber | a typed skill and a typed command with `effort`: the model call runs at that level, and the next prompt runs at the session's level; a level that the model lacks goes down | ❌ W0 | ⬜ pending |
| 05-01-T1, 05-01-T2, 05-01-T3 | 05-01 | 1 | FMRUN-01 | — | N/A | unit | the effort words, `${CLAUDE_EFFORT}`, and the level rule against pi-ai's own function (integration), which never lands on `off` | ❌ W0 | ⬜ pending |
| 05-05-T1, 05-05-T2 | 05-05 | 5 | FMRUN-01 | — | N/A | cucumber | `run_plugin_command` and the read of a staged `SKILL.md` start the effort at the next model call | ❌ W0 | ⬜ pending |
| 05-03-T1, 05-03-T2, 05-03-T3, 05-04-T1, 05-04-T2, 05-04-T3, 05-05-T3 | 05-03, 05-04, 05-05 | 3, 4, 5 | FMRUN-02 | T-05-10, T-05-11, T-05-12, T-05-13, T-05-14, T-05-20, T-05-22, T-05-33 | A hook rewrite, a hook `allow`, a stale bridge, or an error cannot let a limited call pass | unit + cucumber | built-in tools, `Bash(<rule>)` with a `PreToolUse` rewrite, path rules with a `PreToolUse` rewrite into the limited file (probe r4), the second pass over MCP rules and proxy calls, `Agent`, `Agent(<type>)`, `Skill` and the `Skill(...)` forms of probe r3; each text, and the hooks that run or do not run | ❌ W0 | ⬜ pending |
| 05-04-T1, 05-04-T2 | 05-04 | 4 | FMRUN-02 | T-05-17, T-05-18, T-05-19 | No spelling or proxy gets past an MCP limit, and a failed read of Pi's tools refuses the call | unit + cucumber | an MCP tool under each implementation, a proxy call, a call from code; no `PreToolUse` hook runs; a direct call whose name Pi does not list passes, and a proxy call that names a limited tool is refused even when Pi does not list it | ❌ W0 | ⬜ pending |
| 05-06-T1, 05-06-T2, 05-06-T3 | 05-06 | 6 | FMRUN-02 | T-05-24, T-05-25, T-05-26, T-05-27, T-05-28, T-05-34 | A limit follows into a background child, both of its handlers judge it with no open record, a child that cannot read it refuses every tool call, and a child cannot change it for others | unit + cucumber | a stand-in child refuses an inherited whole tool before its hooks and an inherited `Bash(rm *)` after them; a stand-in child with an unreadable value refuses every tool call; a real background child is refused the tool; the variable is gone after the run; a `pi` outside pi-subagents ignores it | ❌ W0 | ⬜ pending |
| 05-01-T1, 05-02-T1, 05-02-T2, 05-02-T3 | 05-01, 05-02 | 1, 2 | FMRUN-03 | T-05-04, T-05-05, T-05-06, T-05-08 | Every end gives the session its settings back | unit + cucumber | finished, Escape, failed, session switch, kill and resume; compaction and a queued message keep the settings; nested skills; a user's own change stays; a model switch | ❌ W0 | ⬜ pending |
| 05-07-T1, 05-07-T2 | 05-07 | 7 | FMRUN-08 (part) | — | N/A | unit + cucumber | install names neither field as dropped, and names an effort value that does not apply | ✅ update | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

No task installs a framework. The files below do not exist yet, and each lands with the task that needs it, in the same commit as its consumer (the commit hook runs direct coverage and dead-code checks on staged pairs).

- [ ] Harness: the scripted model logs the thinking level of each call, with a step that states it
- [ ] The pairs of the run record, the limit rules, the level rule, and the tool list module
- [ ] The integration test of the level rule against pi-ai
- [ ] The feature files or scenarios for run settings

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
