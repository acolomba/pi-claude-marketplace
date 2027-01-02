---
phase: 10
slug: shell-environment-and-watch-hooks
status: passed
nyquist_compliant: false
wave_0_complete: false
---

# Phase 10 validation

Use the Marbles lock for every Cucumber run, including dry runs and checks containing them. Run isolated owner tests and direct coverage during development. Exercise both selected profiles on the changed hook features. Run the combined full check after committing. Record the Node version, commit, exit status and profile results here.

| Requirement | Evidence needed |
| --- | --- |
| PHEV-10 | D-CPL10-01, seven declined ledger entries, unchanged CLI |
| PENF-02 | D-CPL10-02, native Bash and child trial, unchanged MCP checks |
| PENF-01 | Explicit and implicit PowerShell exclusion, both spawn lanes, FileChanged delivery and native import limits |
| PHEV-03 | One dispatch per path on first run and successful compaction, no repeats, no fabricated paths |
| PHEV-04 | Static and dynamic targets, external create, rewrite, replacement, deletion, stale replies and disposal |
| PHEV-05 | D-CPL10-04 declines the event and all five related rows. No observation or veto. |

## Focused evidence

Marbles used Node v24.15.0, the shared lock and both optional peer profiles. The Phase 9 merge at beab967e includes 33de66223. The 123 adapter regressions and 46 builtin regressions all passed. The seven new scenarios passed with 119 steps on the adapter profile, seed 818773. A separate shell and file run passed 11 cases and skipped five Windows-only cases. Those skips supply no Windows evidence.

The first combined check at bb312a50d6467715ded251f5a5a52184e27f4173 failed in the index test for a forked command. Its synthetic before_agent_start omitted prompt options. Reading the optional structured list defensively fixed that test. The index and six affected hook pairs passed direct coverage after the lifetime corrections.

After the guard changes at d59a403c all eight focused adapter cases and 135 steps passed, including the explicit asyncRewake case. Normal commit hooks passed.

## Combined gate

On Marbles, Node v24.15.0, `npm run check` exited 0 at `d015462eb16ceb22d7ab2762ccc3e95c588459d8` with the shared lock. The combined Phase 9 and 10 inputs passed static checks, unpaired tests, integration and all direct coverage checks (651 LCOV records). The adapter run passed 5,494 cases and skipped the five Windows-only cases (seed 676459). The builtin run passed all 401 cases (seed 563306). That run preceded the decision on PHEV-05.

## ConfigChange decision verification

On Marbles, Node v24.15.0, `npm run check` exited 0 under the shared lock at `0d79e3ff0156c7b5ccd100b425cc948b04bdc387`. Static checks, unpaired tests, integration and direct coverage passed. Adapter reported 5499 scenarios (5494 passed, 5 skipped). Builtin reported 401 scenarios (401 passed). The five skipped Windows cases provide no native Windows evidence.
