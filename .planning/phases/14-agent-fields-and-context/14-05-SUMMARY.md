---
phase: 14-agent-fields-and-context
plan: "05"
requirements-completed: [PAGT-01, PAGT-05]
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/agent-runtime.ts
    - extensions/pi-claude-marketplace/edge/agent-request.ts
    - features/agent/limits.feature
    - features/step_definitions/agent/limits.steps.ts
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
coverage:
  - id: D1
    description: Stop a child after the last allowed tool turn and explain the partial fork result.
    requirement: PAGT-01
    verification:
      - kind: e2e
        ref: "features/agent/limits.feature :: An agent stops after two turns in the foreground and background and a fork reports partial work"
        status: pass
      - kind: unit
        ref: test/edge/agent-runtime.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Retain a smaller compaction window and set the child request cache lifetime.
    requirement: PAGT-05
    verification:
      - kind: e2e
        ref: "features/agent/limits.feature :: An agent keeps its compaction window and prompt cache lifetime"
        status: pass
      - kind: unit
        ref: test/edge/agent-request.test.ts
        status: pass
    human_judgment: false
---

# Child runtime and integration

The extension registers one set of handlers for an installed child. A waiting fork claims its session so the ordinary handler skips it. A detached child uses its launch binding. An ended parent cannot attach another handler. The model request uses the selected agent's staged form.

The turn counter resets on each start. A reply that uses tools on the last turn records the limit before it aborts. A normal text reply on the last turn completes as usual. The waiting fork reads its own launch's limit to report partial work. Other aborts retain their original meaning. pi-subagents controls how direct or detached runs report an abort.

Pi handles compaction with the child's smaller model window. Its reserve still applies. For Anthropic Messages, the request handler changes only existing cache markers and removes named effort settings for integer effort. It leaves schema and tool input data alone.

The parity ledger links the agent and fork capabilities to their behavioral scenarios and records the remaining companion and provider limits. D-CPL14-01 preserves the local-memory warning. D-CPL14-02 governs instruction and Git context.

## Verification

Before the runtime change the scripted tool loop reached four requests. Afterward, the two scenarios of `features/agent/limits.feature` passed with 15 steps. The loop made two requests each in the foreground, background and waiting fork. The fork reported a partial result. The generated file retained the compaction window and TTL. Direct coverage passed for the runtime, request processing, fork launch, fork runner and extension entry point. See the phase verification for combined checks.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both runtime deliverables have automated coverage. The owner tests and feature files exist in the staged tree.
