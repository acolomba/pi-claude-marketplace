---
phase: 01-identical-scope-roots
plan: 07
subsystem: invocation
tags: [scope-roots, skills, commands, trust, aliases, cucumber]

requires:
  - phase: 01-identical-scope-roots
    provides: "projectScopeLoads (plan 01-05); AGENT_FOLDERS and the agent-folder spellings of the world (plans 01-02, 01-04)"
provides:
  - "User-first classification of a staged skill (orchestrators/skill-invocation.ts) and of a staged command (orchestrators/command-invocation.ts)"
  - "projectScopeLoads at the alias completion, the /skill: invocation, the alias resolution, the typed command, the command tool's run and listing, the skill read fill, and typed expansion"
  - "PiProfile.agentFolder and the two scripted-model agent-folder steps"
  - "features/plugin/shared-scope-roots-invocation.feature: three scenarios"
affects: [01-08 docs]

actuals:
  tokens: 10700
  tasks: 3
  commits: 3
plan_head_before: b35b37d2d6eea46dccb940739d798f97ea192fd4
plan_head_after: 49617128

tech-stack:
  added: []
  patterns:
    - "An event-time reader keeps its synchronous ctx reads, then awaits projectScopeLoads with Pi's trust answer before it calls the orchestrator"
    - "An edge unit test of a shared layout sets PI_CODING_AGENT_DIR to the mocked cwd's .pi (restored through restoreEnvironmentAfter), so the real relation answers shared with no new parameter"

key-files:
  created:
    - features/plugin/shared-scope-roots-invocation.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - extensions/pi-claude-marketplace/edge/command-invocation.ts
    - extensions/pi-claude-marketplace/edge/command-tool.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts
    - features/support/world.ts
    - features/step_definitions/model.steps.ts
    - test/orchestrators/skill-invocation.test.ts
    - test/orchestrators/command-invocation.test.ts
    - test/edge/skill-aliases.test.ts
    - test/edge/command-invocation.test.ts
    - test/edge/command-tool.test.ts
    - test/edge/skill-read.test.ts
    - test/orchestrators/typed-expansion.test.ts

key-decisions:
  - "The edge readers get no new injected parameter: their tests reach a shared relation by pointing PI_CODING_AGENT_DIR at the mocked cwd's .pi folder, which the real relation reads as shared"
  - "The typed command's request builder stays synchronous and leaves out projectTrusted; send takes Pi's answer and settles the effective one"
  - "The invocation scenarios expect the skill path as {project dir}/.pi/..., because the token projection replaces the project folder before the agent folder, and both name the one shared folder"

patterns-established:
  - "A profile Pi can take this project's .pi folder as its agent folder through PiProfile.agentFolder; the trust file, the built-in MCP check, and the run tokens follow it"

requirements-completed: [ISO-04, ISO-01]

coverage:
  - id: D1
    description: "A staged skill or command whose path is both roots' staged path is the user scope's; a project-only path stays the project's and is still refused in an untrusted project (D-LOC-01)"
    requirement: ISO-01
    verification:
      - kind: unit
        ref: "test/orchestrators/skill-invocation.test.ts#ISO-01: frames a skill of a shared store as the user's in an untrusted project"
        status: pass
      - kind: unit
        ref: "test/orchestrators/command-invocation.test.ts (ISO-01 invoke and listing cases)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The alias completion, /skill: invocation, alias resolution, typed command, command tool run and listing, skill read fill, and typed expansion pass projectScopeLoads, so a trusted shared layout reads the project as unloaded and a distinct one as loaded; the plugin names cache sees both answers"
    requirement: ISO-04
    verification:
      - kind: unit
        ref: "test/edge/{skill-aliases,command-invocation,command-tool,skill-read}.test.ts, test/orchestrators/typed-expansion.test.ts (ISO-04 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A shared store's skill runs its context command in a project Pi does not trust and in one it trusts, and its slash command runs its context command in a project Pi does not trust"
    requirement: ISO-04
    verification:
      - kind: other
        ref: "features/plugin/shared-scope-roots-invocation.feature (adapter profile)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Distinct roots keep the D-LOC-01 refusals and the alias behavior"
    requirement: ISO-04
    verification:
      - kind: other
        ref: "features/skill/project-trust.feature, features/plugin/project-trust.feature, and the full npm run check (both cucumber profiles)"
        status: pass
    human_judgment: false

duration: 41min
completed: 2026-12-18
status: complete
---

# Phase 1 Plan 07: A shared store's skills and commands run as the user's Summary

**A skill or slash command whose staged path is both scopes' is classified as the user scope's, and every event-time reader asks `projectScopeLoads`, so a shared store's skills and commands run, list, and complete once, as the user's, whether Pi trusts the project or not.**

## Performance

- **Duration:** about 41 min, including about 18 min for the full `npm run check`
- **Started:** 2026-12-18T20:34:41Z
- **Completed:** 2026-12-18T21:15:09Z
- **Tasks:** 3
- **Files modified:** 17 (1 created)

## Accomplishments

- `findBridgedSkill` tests the user root's staged path first, and `locateStagedCommand` tries the user root first. The two paths are equal only when the roots are one folder spelled the same way, so distinct roots classify as before.
- `edge/skill-aliases.ts` asks `projectScopeLoads` at the alias completion, the `/skill:` invocation, and the alias resolution. The resolution chains it before `names.get`, so the existing failure handler still catches a table that cannot load.
- `edge/command-invocation.ts`: `commandRequest` stays synchronous and leaves out `projectTrusted`. `send` takes Pi's answer and awaits the effective one inside its try.
- `edge/command-tool.ts`: the run and the listing take the effective answer, so a shared store's commands are listed for the model in an untrusted project.
- `edge/skill-read.ts` and `orchestrators/typed-expansion.ts` take the effective answer. In typed expansion the call sits inside the existing try.
- Harness: `PiProfile.agentFolder` (`"this project's .pi folder"`). The trust write, `startProfilePi`'s sandbox, the onboarding wait, and the run tokens use that folder. There are two new steps: the untrusted one, and `..., trusting the project`. The private `saveSandboxTrust` became unused and was folded into `saveTrust`.
- `features/plugin/shared-scope-roots-invocation.feature` has three scenarios: a skill untrusted, a skill trusted, and a slash command untrusted.

## Task Commits

1. **Task 1: A shared store's skill runs its context command in a project Pi does not trust (tracer)** - `3d0e2b1a` (feat)
2. **Task 2: A shared store's slash command runs as the user's, and the model's command tool offers it** - `bf88d286` (feat)
3. **Task 3: The skill read fill and typed expansion read a shared store once** - `49617128` (feat)

## Decisions Made

See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Expected skill path token in the invocation scenarios**
- **Found during:** Task 1
- **Issue:** The plan's expected text named the skill as `{agent dir}/pi-claude-marketplace/...`. `projectTokens` (features/lib/run-tokens.ts) replaces the project folder before the agent folder. When the agent folder is `<project>/.pi`, the actual text therefore reads `{project dir}/.pi/pi-claude-marketplace/...`. The first trusted run failed only on this.
- **Fix:** Both skill scenarios expect `{project dir}/.pi/...`. That is the same shared folder. Projection was not changed, because `run-tokens.ts` is outside this plan and other features depend on its order.
- **Files modified:** `features/plugin/shared-scope-roots-invocation.feature`
- **Commit:** `3d0e2b1a`

**2. [Rule 3 - Blocking] `saveSandboxTrust` removed**
- **Found during:** Task 1
- **Issue:** The profile's trust write must go to the profile's agent folder. Its only caller now calls `saveTrust` with that folder, so the private wrapper was unused, which fails the type check.
- **Fix:** Folded its comment into `saveTrust` and deleted it.
- **Files modified:** `features/support/world.ts`
- **Commit:** `3d0e2b1a`

No product code outside the plan's files changed.

## Failing without the change

Each run swapped the task's product sources back to their HEAD bytes and kept the new tests, the harness, and the feature. The sources were then restored. No scratch worktree was used, and nothing from these runs was committed.

- **Skill untrusted** ("A shared store's skill runs its context command in a project pi does not trust (ISO-04)"): **failed before the change**. The model received no call, because the skill read as the project's and the untrusted project refused it. So Pi treats the project as untrusted when its `.pi` folder is the agent folder.
- **Skill trusted** ("... in a project pi trusts (ISO-04)"): this **stays as a guard**. With both sources at HEAD it passes. With only the trust change in place (`skill-aliases.ts` changed, `skill-invocation.ts` at HEAD), it **fails**: a shared skill classified as the project's is refused once the project is unloaded. It pins the classification that the trust change needs.
- **Command untrusted** ("A shared store's slash command runs its context command in a project pi does not trust (ISO-04)"): **failed before the change**, with no model call. The two skill scenarios passed in the same run.
- **Unit RED:** with the sources at HEAD, these new cases failed:
  - Task 1: 4 cases (the shared skill classification, and the alias, invocation, and completion cases).
  - Task 2: 4 cases (the shared command invoke and listing, the typed command, and the command tool).
  - Task 3: 2 cases (the skill read fill and typed expansion).
  - Every distinct-relation case passed at HEAD, as expected.

## Remaining `ctx.isProjectTrusted()` reads (Task 3)

`git grep -n 'ctx.isProjectTrusted()' -- extensions/pi-claude-marketplace/edge extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts`:

- `edge/command-invocation.ts:149`: Pi's answer, which `send` passes to `projectScopeLoads`.
- `edge/command-tool.ts:113`: `piTrusts`, passed to `projectScopeLoads` in the run.
- `edge/command-tool.ts:143`: an argument to `projectScopeLoads` (the listing).
- `edge/skill-aliases.ts:109, 204, 248`: arguments to `projectScopeLoads`.
- `edge/skill-read.ts:63`: `piTrusts`, passed to `projectScopeLoads`.
- `orchestrators/typed-expansion.ts:113`: an argument to `projectScopeLoads`.
- `edge/handlers/plugin/autoapply.ts:62` and `edge/handlers/plugin/info.ts:78`: the read handlers that plan 01-03 left as they were, which honor `ScopeReadView`.

## TDD Gate Compliance

Each task's tests and code went into one `feat(scope): ...` commit. There is no separate `test(...)` RED commit, because the commit hook runs the staged source-test pairs and `--no-verify` is not allowed. The RED runs above stand in for the RED commit, as they did for plans 01-02 and 01-05. Each new case failed on its assertion, not on a load error.

## Verification

- Task 1 verify: exit 0. That covers the unit suites (100 tests), `typecheck`, `fallow`, `check:features`, 100% direct coverage of both sources, and cucumber `adapter` on the new feature plus `features/skill/project-trust.feature` (7 scenarios passed).
- Task 2 verify: exit 0. That covers the unit suites (91 tests), `typecheck`, `fallow`, `check:features`, 100% direct coverage of the three sources, and cucumber `adapter` on the new feature plus `features/plugin/project-trust.feature` (10 scenarios passed).
- Task 3 verify: exit 0. That covers the unit suites (42 tests), `typecheck`, `fallow dupes`, and 100% direct coverage of both sources.
- `npx fallow dupes` was clean before each commit, and the commit hook passed on all three commits.
- **Full `npm run check`, once, on the final code commit `49617128`: exit 0.** It includes cucumber `adapter` (2710 scenarios passed) and `builtin` (249 passed), and `test:coverage:direct:all` (412 records). It also covers `features/skill/aliases.feature` and `features/slash-command/aliases.feature`.
- Acceptance greps: `projectScopeLoads` appears in `skill-aliases.ts` 4 times, `command-tool.ts` 3, `command-invocation.ts` 2, `skill-read.ts` 2, and `typed-expansion.ts` 2. The feature title and `Check: command-ran` each appear once, and the untrusted agent-folder step once.

## Issues Encountered

None beyond the deviations above.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Every event-time reader sees a shared store once, as the user scope. Plan 01-08 can document D-SI-01 and the reader behavior.

## Self-Check: PASSED

- Files: `features/plugin/shared-scope-roots-invocation.feature` is present.
- Commits: `3d0e2b1a`, `bf88d286`, and `49617128` are ancestors of HEAD. `git rev-list --count b35b37d2..49617128` is 3.
