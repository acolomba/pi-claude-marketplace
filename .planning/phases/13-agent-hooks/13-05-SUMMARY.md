---
phase: 13-agent-hooks
plan: "05"
subsystem: testing
tags: [hooks, agent, cucumber, faux, pi-subagents]
requires:
  - phase: 13-01
    provides: Recorded permission and companion limits
provides:
  - Installed SessionStart mismatch with the companion loaded
  - Independent model scripts and child records keyed by launch
  - Bounded release and checkpoint protocol for structured tool calls
affects: [13-12, 13-13, 13-14, 13-15, 13-16]
tech-stack:
  added: []
  patterns: [passive Pi event observation, synchronous script reservation]
key-files:
  created:
    - features/hook/agent-hooks.feature
    - features/step_definitions/hook/agent-hooks.steps.ts
    - test/architecture/agent-hook-script.test.ts
  modified:
    - features/lib/hook-files.ts
    - features/lib/scripted-model/script.ts
    - features/lib/scripted-model/extension.ts
key-decisions:
  - "Bind a scenario key in the task to the generated agent name in the bus request. Count answers for each exact active agent tag."
  - "Use the registered faux provider and Pi event bus in the architecture tests."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: An installed SessionStart mismatch leaves the child script unused across reload and an ordinary turn.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-hooks.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Main, evaluator and child calls share a model without sharing replies.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/architecture/agent-hook-script.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 8732
  tasks: 2
  commits: 2
plan_head_before: 5d978462dcd276bca3242540de0d29292f637fe0
plan_head_after: b19011cca200c7dbf0bc737b855a2c3382399d87
duration: 30min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 05: Scripted agent hooks Summary

Pi installed a SessionStart agent hook with the mismatch reason and left the child script untouched through reload and a normal turn. Two synthetic children on the same model finished in reverse order and only the first child consumed its corrected result.

## Task Commits

1. `90cd0e35` added the installed mismatch, scripted child declarations, passive event observer and per-child requests.
2. `b19011cc` added tool holds, shared-model routing and ten architecture cases.

## Fixture API for Plans 13-12 through 13-16

- Start the profile with the installed pi-subagents companion. Put a unique marker such as `[[check]]` in the hook rule before the event. Use `Given the agent hook "check" on "faux/faux-1" plays these steps:` with the regular script table. A structured reply uses tool `structured_output` with arguments `{"value":{"ok":false,"reason":"Denied."}}`. For a zero-call check use `Then the agent hooks have no child activity`.
- For programmatic control use `writeAgentScript(harness, model, key, steps)` from `features/lib/scripted-model/script.ts`. A key is 1 to 64 letters, digits, underscores or hyphens. Each model and key may be armed once. A reply or tool step accepts `hold: true` through this API. The fixed script file is `agent-hook-scripts.json` inside the scenario harness.
- `readAgentActivity(harness)` returns the complete `bus` and `calls` arrays in their respective file orders. The observer writes `agent-hook-bus.jsonl` for registration, request, started, update, response and cancel. It records identifiers, the fixture key, tools, structured request flag, faux model, tool count, status and numeric usage fields when present. It never answers the bus. Raw result data, errors, plugin paths and diagnostic payloads from the bus stay out of the log.
- `agent-hook-calls.jsonl` captures model, tag, key, index, overflow, advertised tool names, wrapped schema check and synthetic conversation rows. The wrapped check requires an object with required `value` containing an object with required boolean `ok`. Only user rows keep their text. A missing or malformed tag, an unregistered launch, an unarmed key or an invalid wrapper cannot spend a valid reply. A tool-bearing main request and a tool-free prompt request can share the same armed model.
- The release key is `agent:<generated name>` for a child and the model ID for a held prompt. `HOOK_EVENTS` names `hook-events.jsonl`. It holds ordered pairs of event and release key for every child start and return, including overflow. Append a JSON string and newline to `HOOK_SIGNALS` (`hook-signals.jsonl`). The string `check:<release key>` requests a next-turn checkpoint, the key alone releases that player and `*` releases all pending and future players. Each wait is bounded at 15 seconds. Register a wildcard release with the world and release in a finally block when holding children. The architecture test drains both promises in its finally block and removes the temporary home after each case.

## Verification

Node v26.15.1 used isolated homes, cached peers and local scripted models. The following checks exited 0.

- At `90cd0e35`, `npm run typecheck`, `npm run check:features` and `npm run test:cucumber:profile -- --profile adapter features/hook/prompt-hooks.feature features/hook/handler-types.feature features/hook/agent-hooks.feature` passed before and after the commit. All 40 scenarios and 655 steps passed each time.
- At `b19011cc`, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/agent-hook-script.test.ts` passed all ten cases. `npm run typecheck`, `npm run fallow`, `npm run check:features` and `npm run test:cucumber:profile -- --profile adapter features/hook/agent-hooks.feature features/hook/prompt-hooks.feature features/skill/fork.feature` passed all 53 scenarios and 777 steps. No selected case was skipped. The new feature has no MCP tags.
- Fallow audits against `5d978462`, the scoped pre-commit checks and both commit hooks including `npm run check:commit` passed. No production source pair changed.

## Reversible Controls

All controls exited 1 on their expected assertions and GSD accepted the evidence. The controls were removed.

- In “A SessionStart agent hook reports a mismatch without starting a child”, an injected request with ID `stray` failed the final empty bus comparison after the known main reply.
- In “keeps the main and prompt replies separate on the child's model”, the shared cursor returned `review, crossed, crossed` instead of `first, review, last`.
- In “releases two held tool replies in reverse order and keeps the corrected answer on its child”, ignoring tool holds added both returns before the checkpoint.
- In “refuses a tagged request without a registered agent”, dropping the registration check returned an answer without the expected error.

## Deviations from Plan

Fallow identified a helper exposed solely for the tests. The final tests exercise the registered provider through Pi's stream and event bus and the player remains private. Node's standalone JUnit format lacked a suite wrapper. TAP reports supplied the architecture failure evidence.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

A positive installed agent delegation follows in 13-12. The current positive cases synthesize peer traffic. D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review. The coordinator owns shared planning state and the combined-tree checks.

## Self-Check: PASSED

All six task files and this summary exist. Both task commits are ancestors of HEAD. The production source tree matches the worktree base.
