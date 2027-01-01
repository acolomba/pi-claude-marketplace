---
phase: 14-agent-fields-and-context
plan: "04"
subsystem: agents
tags: [pi-subagents, skills, frontmatter]
requires:
  - phase: 14-01
    provides: Observed provider behavior for integer effort
provides:
  - Agent name fallback and carriage return repair
  - An explicit signal for integer effort
  - A limit of 32 entries and launch-time lookup of other plugins' skills
affects: [14-05]
tech-stack:
  added: []
  patterns: [Stored skill aliases, scope trust checks]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/agent-models/qualified-skills.ts
    - test/orchestrators/agent-models/qualified-skills.test.ts
    - features/agent/source-fields.feature
    - features/step_definitions/agent/source-fields.steps.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/agents/discover.ts
    - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - extensions/pi-claude-marketplace/bridges/skills/skill-names.ts
key-decisions:
  - "An integer effort leaves the provider level unset, as in the child trials."
  - "Qualified references follow the installed skill aliases, user scope first."
requirements-completed: [PAGT-05]
coverage:
  - id: D1
    description: "An agent whose name exceeds 256 characters takes its file name."
    requirement: PAGT-05
    verification:
      - kind: e2e
        ref: "features/agent/source-fields.feature :: An agent whose name exceeds 256 characters takes its file name"
        status: pass
    human_judgment: false
  - id: D2
    description: "Repair keeps an agent's tool list when lone carriage returns end its lines."
    requirement: PAGT-05
    verification:
      - kind: e2e
        ref: "features/agent/source-fields.feature :: Repair keeps an agent's tool list when lone carriage returns end its lines"
        status: pass
    human_judgment: false
  - id: D3
    description: "An integer effort sets no named thinking level and gives no warning."
    requirement: PAGT-05
    verification:
      - kind: e2e
        ref: "features/agent/source-fields.feature :: An integer effort sets no named thinking level and gives no warning"
        status: pass
    human_judgment: false
  - id: D4
    description: "The agent preloads the 32nd skill and ignores the 33rd."
    requirement: PAGT-05
    verification:
      - kind: e2e
        ref: "features/agent/source-fields.feature :: The agent preloads the 32nd skill and ignores the 33rd"
        status: pass
    human_judgment: false
  - id: D5
    description: "An agent preloads the current skill of another plugin and skips a missing skill."
    requirement: PAGT-05
    verification:
      - kind: e2e
        ref: "features/agent/source-fields.feature :: An agent preloads the current skill of another plugin and skips a missing skill"
        status: pass
    human_judgment: false
duration: 20min
completed: 2026-12-30
status: complete
---

# Phase 14 Plan 04: Agent fields and skill preloads

The agent bridge repairs lone carriage returns before it reads YAML. It uses the file name if the declared name exceeds 256 characters.

## Accomplishments

- An integer effort sets a flag for the child. A valid explicit thinking level still takes precedence.
- The first 32 entries count before lookup and deduplication. Same-plugin skills remain in the staged agent.
- The child reads other plugins' skills at launch, so a replacement reaches the next run. It skips missing and disabled skills. A trusted project can supply a skill that the user scope lacks. Each skill gets its own plugin's options, with sensitive values masked.

## Verification

On Node v26.15.1 all five examples failed before implementation. The adapter profile passed all five serially with `npm run test:cucumber:profile -- --profile adapter --parallel 1 features/agent/source-fields.feature`. The seven affected source and test pairs reached 100% direct coverage. The integrated wave owns the commit, wider checks and state updates.

## Deviations from Plan

The child needs access to the install state, so the lookup lives in the agent orchestrator. An extra assertion in the cross-plugin example showed that a fallback description could admit an undescribed skill. Staging now records `preload: false` on a skill that lacks both an authored description and `when_to_use`. Existing staged copies need restaging to gain this marker.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The new files exist. The coverage classifier accepted all five entries without errors.
