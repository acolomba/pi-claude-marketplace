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
| TBD | TBD | TBD | FMRUN-01 | — | N/A | unit + cucumber | a typed skill and a typed command with `effort`: the model call runs at that level, and the next prompt runs at the session's level; a level that the model lacks goes down | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | FMRUN-01 | — | N/A | unit | the effort words, `${CLAUDE_EFFORT}`, and the level rule against pi-ai's own function (integration) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | FMRUN-01 | — | N/A | cucumber | `run_plugin_command` and the read of a staged `SKILL.md` start the effort at the next model call | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | FMRUN-02 | T-05-xx | A hook rewrite, a hook `allow`, a stale bridge, or an error cannot let a limited call pass | unit + cucumber | built-in tools, `Bash(<rule>)` with a `PreToolUse` rewrite, path rules, `Agent`, `Agent(<type>)`, `Skill`; each text, and the hooks that run or do not run | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | FMRUN-02 | T-05-xx | No spelling or proxy gets past an MCP limit | unit + cucumber | an MCP tool under each implementation, a proxy call, a call from code; no `PreToolUse` hook runs | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | FMRUN-02 | T-05-xx | A limit follows into a background child, and a child cannot change it for others | unit + cucumber | a real background child is refused the tool; the variable is gone after the run; a `pi` outside pi-subagents ignores it | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | FMRUN-03 | T-05-xx | Every end gives the session its settings back | unit + cucumber | finished, Escape, failed, session switch, kill and resume; compaction and a queued message keep the settings; nested skills; a user's own change stays; a model switch | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | FMRUN-08 (part) | — | N/A | unit + cucumber | install names neither field as dropped, and names an effort value that does not apply | ✅ update | ⬜ pending |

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
