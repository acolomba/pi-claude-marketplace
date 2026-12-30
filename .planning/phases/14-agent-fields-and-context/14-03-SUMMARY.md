---
phase: 14-agent-fields-and-context
plan: "03"
subsystem: agents
tags: [pi-subagents, git, memory]
requires:
  - phase: 14-01
    provides: Child prompt trials and decisions D-CPL14-01 and D-CPL14-02
provides:
  - Native instruction flags and a local Git status report for child prompts
  - Bounded reads of an installed agent's notes in a fork
affects: [14-05]
tech-stack:
  added: []
  patterns: [Local Git lane, pi-subagents instruction flags]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/agent-context.ts
    - test/orchestrators/agent-context.test.ts
    - features/step_definitions/agent/context.steps.ts
  modified:
    - extensions/pi-claude-marketplace/domain/fork-agent.ts
    - extensions/pi-claude-marketplace/domain/name.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - extensions/pi-claude-marketplace/platform/git-process.ts
    - extensions/pi-claude-marketplace/platform/git.ts
    - features/agent/invocation.feature
    - features/skill/fork.feature
key-decisions:
  - "D-CPL14-01 keeps local memory with pi-subagents and preserves the install warning."
  - "D-CPL14-02 retains Git status when omitClaudeMd omits instruction files."
requirements-completed: [PAGT-02, PAGT-03]
coverage:
  - id: D1
    description: Ordinary children inherit both instruction files and Git status. The omit flag removes both files. Explore and Plan skip all three.
    requirement: PAGT-02
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature :: An agent gets git status and skips both instruction files only with omitClaudeMd set to true"
        status: pass
      - kind: e2e
        ref: "features/skill/fork.feature :: A fork gets its agent's instructions, git status and saved notes"
        status: pass
    human_judgment: false
  - id: D2
    description: A fork sees only its own user or project notes.
    requirement: PAGT-03
    verification:
      - kind: e2e
        ref: "features/skill/fork.feature :: A fork gets its agent's instructions, git status and saved notes"
        status: pass
      - kind: unit
        ref: test/orchestrators/agent-context.test.ts
        status: pass
    human_judgment: false
duration: 26min
completed: 2026-12-30
status: complete
---

# Phase 14 Plan 03: Agent and fork context summary

Pi-subagents handles the instruction files. The child adds a Git status report and, for a fork to an installed agent, the saved notes for that agent.

## Accomplishments

- The generated file and runtime copy set both instruction flags. General-purpose inherits both sets of instructions. Explore and Plan inherit neither and run no status command.
- Git runs on the local lane with optional index writes disabled. The snapshot gives the current branch, the default branch from the local origin HEAD with a fallback to `main`, changed paths and up to five short hashes and commit subjects. It skips submodules, disables lazy fetching and stops at 2,000 UTF-16 code units. A new repository has no recent commits section. A failed status read leaves the rest of the prompt intact.
- A fork checks the notes folder against the installed file name before it reads up to 200 lines or 16 KiB of `MEMORY.md`. The fork skips missing files, links, nonregular files and files with more than one hard link. A direct agent already gets its notes from pi-subagents.

## Verification

On Node v26.15.1, all eight new examples failed at the prompt assertions before implementation and passed after it. The adapter profile passed all 57 scenarios in `features/skill/fork.feature`. All eight prompt examples passed again with checks for the branch and recent commits. The 15 affected source and test pairs reached 100% direct coverage. The integrated wave owns the implementation commit, state updates and full phase checks.

## Deviations from Plan

The Git transport and its existing export in the marketplace module needed local reads for `status`, `symbolic-ref` and `log`. All three use fixed arguments and accept no operands from the plugin. The staging error case now uses a 256-character name so the name fallback still leaves a file name too long for the filesystem.

## Limits

A fork reads project notes in the nearest Pi project in its checkout. It does not follow a linked worktree to the main checkout or follow a linked `.pi` folder. Local memory keeps its existing warning under D-CPL14-01.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The new files exist. The GSD coverage check passed both deliverables with no errors.
