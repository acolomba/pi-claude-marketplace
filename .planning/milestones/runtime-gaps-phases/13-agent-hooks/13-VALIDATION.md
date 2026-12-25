---
phase: "13"
slug: "agent-hooks"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-22"
---

# Agent hook validation

Use isolated homes, synthetic files, local scripted providers and local
companions. No network probes against providers or access to real credentials.
Require an observed failure for every new behavioral scenario.


### Test framework and sampling

Use the existing Node runner with isolated Pi home, plus Cucumber `adapter` and `builtin`. The table gives focused commands, with names for proposed files. Treat full profile and combined-tree runs separately from short focused checks. Record the failing control and the passing result. [VERIFIED: .agents/skills/local-verification/rules/commands.md:7-15] [VERIFIED: .agents/skills/cucumber/rules/layout.md:5-18]

### Phase Requirements → Test Map

| ID | Behavior and proposed scenario titles | Test and quick command | Coverage today |
|---|---|---|---|
| HTYP-06 | A hook without the companion names the requirement. After restaging the same plugin runs once. Include skill-only, mixed, skipped and mismatch cases. | Cucumber proposed `features/hook/agent-hooks.feature`. Unit `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/pi-subagents-need.test.ts` | Extend dependency owner and create feature. [VERIFIED: domain/components/hooks/pi-subagents-need.ts:27-62] |
| HTYP-06 | A denied read sends the reason and the turn continues. A successful check allows the action. A failed judge leaves it unchecked. Verify mixed sibling outcomes, Stop and input policy through owner tests for unprobed events. | Proposed `features/hook/agent-outcomes.feature`. Unit `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/dispatch-agent.test.ts` | New pair and scenarios. [VERIFIED: .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md:30-38,91-96] |
| HTYP-06 | Concurrent checks receive their own answers. Late, malformed and over-budget replies never deny the action. Check synchronous acknowledgement, disposal, loser cleanup and stale trust. | Unit `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/platform/subagent-bus.test.ts` and real-peer P1/P3 conformance | Extend the bus owner. Add scripted peer fixture. [VERIFIED: platform/subagent-bus.ts:435-511] |
| HTYP-06, HTYP-08 | A hook child cannot launch another child. Background and observer-only sessions skip checks. Test no hook on its own calls, no real credential access, missing guard, withheld response, shutdown, offline commands and reload. | Proposed `features/hook/agent-isolation.feature`. Quick owner `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/observed-subagent.test.ts` | Extend observer and Phase 6 child tests. [VERIFIED: bridges/hooks/observed-subagent.ts:43-60] [VERIFIED: .planning/phases/06-forked-skills/06-03-SUMMARY.md:76-80] |

### Wave 0 gaps

- Add a local scripted child path to the existing model fixture. Distinguish parent, prompt judge and structured child by the tool schema and unique tag. Log only fixture metadata. Assert complete tool inventory, identity, event substitution, transcript path, elapsed deadline and exact response count. Include parallel replies in reverse order. [VERIFIED: features/lib/scripted-model/extension.ts:520-559] [VERIFIED: P1–P3]
- Add peer conformance tests only for facts unavailable to public steps. Keep a first comment identifying the class. Include native restrictions and cancellation behavior, static command-wire catalog checks and both fresh and persisted inventories. [VERIFIED: .agents/skills/typescript-unit-tests/SKILL.md:28-40] [VERIFIED: .planning/phases/12-prompt-hooks/12-08-SUMMARY.md:77-79]
- Per edit run the owner command and `npm run test:coverage:direct -- <path>`. For each changed feature run `npm run test:cucumber:profile -- --profile adapter <path>` and repeat for builtin as applicable. Run `npm run check:features` and `npm run test:cucumber`. Record the hook's `npm run check:commit` when applicable. Run `npm run check` on the combined tree after wave merges, at the phase and merge gates and before handoff. Reuse only unchanged inputs with current-session evidence. [VERIFIED: .agents/skills/local-verification/rules/commands.md:5-15] [VERIFIED: .agents/skills/local-verification/rules/gates.md:5-7]

## Sign-off

- [x] Each task has an automated or justified manual check.
- [x] The test harness checks tool isolation and stale ownership.
- [x] Each wave passes the combined npm run check.
- [x] HTYP-06 has recorded evidence and documented companion limits.

## Task checks

Each link includes the command and the condition that fails the check.

- [Network permissions, evidence and local requests](13-01-PLAN.md) covers tasks 1, 2, 3.
- [Structured delegation through the event bus](13-02-PLAN.md) covers tasks 1, 2.
- [Child permissions and session ownership](13-03-PLAN.md) covers tasks 1, 2, 3.
- [Failure notices and timeouts](13-04-PLAN.md) covers tasks 1, 2, 3.
- [Scripted child fixtures](13-05-PLAN.md) covers tasks 1, 2.
- [Eligible agent hook inventory](13-06-PLAN.md) covers tasks 1, 2, 3.
- [Shared scheduling with prompt hooks](13-07-PLAN.md) covers tasks 1, 2.
- [Staging and updates](13-08-PLAN.md) covers tasks 1, 2, 3.
- [Foreground evaluation and usage](13-09-PLAN.md) covers tasks 1, 2, 3.
- [Install and enable reports](13-10-PLAN.md) covers tasks 1, 2.
- [List and info](13-11-PLAN.md) covers tasks 1, 2.
- [Enable agent hooks and verify denial](13-12-PLAN.md) covers tasks 1, 2, 3.
- [Input, post-tool and Stop outcomes](13-13-PLAN.md) covers tasks 1, 2, 3.
- [Child isolation and offline sessions](13-14-PLAN.md) covers tasks 1, 2, 3.
- [Usage and concurrent limits](13-15-PLAN.md) covers tasks 1, 2, 3.
- [Companion markers and recovery](13-16-PLAN.md) covers tasks 1, 2, 3.
- [Compatibility guide and evidence](13-17-PLAN.md) covers tasks 1, 2.

## Final evidence

- `agent-hooks.feature`, `agent-outcomes.feature` and `agent-failures.feature`
  cover checks, denials on all six events, the Stop cap, Escape in the terminal
  and failed checks.
- `agent-isolation.feature` and `agent-offline.feature` cover the child's tools,
  background children and offline commands.
- `agent-limits.feature` and `agent-usage.feature` cover the 12 slots, the call
  budget, the deadline and the usage record.
- `agent-install.feature` covers the companion marker, recovery and the
  `--partial` rule for `SubagentStop`.
- Each wave passed the combined check (STATE.md history). The final
  `npm run check` exited 0 at 7881710c with 3,181 adapter and 262 builtin
  scenarios. The code did not change after it.
