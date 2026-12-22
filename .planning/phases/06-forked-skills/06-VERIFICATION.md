---
phase: 06-forked-skills
verified: 2026-12-22T17:38:57Z
status: passed
score: 8/8 must-haves verified
covered_files:
  - ".fallowrc.json"
  - ".planning/phases/06-forked-skills/06-01-PLAN.md"
  - ".planning/phases/06-forked-skills/06-01-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-02-PLAN.md"
  - ".planning/phases/06-forked-skills/06-02-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-03-PLAN.md"
  - ".planning/phases/06-forked-skills/06-03-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-04-PLAN.md"
  - ".planning/phases/06-forked-skills/06-04-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-05-PLAN.md"
  - ".planning/phases/06-forked-skills/06-05-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-06-PLAN.md"
  - ".planning/phases/06-forked-skills/06-06-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-07-PLAN.md"
  - ".planning/phases/06-forked-skills/06-07-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-08-PLAN.md"
  - ".planning/phases/06-forked-skills/06-08-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-09-PLAN.md"
  - ".planning/phases/06-forked-skills/06-09-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-10-PLAN.md"
  - ".planning/phases/06-forked-skills/06-10-SUMMARY.md"
  - "docs/research/claude-forked-skills.md"
  - "docs/skills-commands-compatibility.md"
  - "extensions/pi-claude-marketplace/bridges/commands/stage.ts"
  - "extensions/pi-claude-marketplace/bridges/commands/staged-command.ts"
  - "extensions/pi-claude-marketplace/bridges/commands/types.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/index.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/runtime.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts"
  - "extensions/pi-claude-marketplace/bridges/skills/stage.ts"
  - "extensions/pi-claude-marketplace/bridges/skills/types.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts"
  - "extensions/pi-claude-marketplace/domain/fork-agent.ts"
  - "extensions/pi-claude-marketplace/domain/fork-plan.ts"
  - "extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts"
  - "extensions/pi-claude-marketplace/edge/command-invocation.ts"
  - "extensions/pi-claude-marketplace/edge/command-tool.ts"
  - "extensions/pi-claude-marketplace/edge/fork-output.ts"
  - "extensions/pi-claude-marketplace/edge/fork-wait-ui.ts"
  - "extensions/pi-claude-marketplace/edge/run-model.ts"
  - "extensions/pi-claude-marketplace/edge/run-settings.ts"
  - "extensions/pi-claude-marketplace/edge/skill-aliases.ts"
  - "extensions/pi-claude-marketplace/edge/skill-read.ts"
  - "extensions/pi-claude-marketplace/fork-child.ts"
  - "extensions/pi-claude-marketplace/index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/command-invocation.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts"
  - "extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts"
  - "extensions/pi-claude-marketplace/persistence/state-io.ts"
  - "extensions/pi-claude-marketplace/platform/pi-api.ts"
  - "extensions/pi-claude-marketplace/platform/subagent-bus.ts"
  - "extensions/pi-claude-marketplace/platform/subagent-child.ts"
  - "extensions/pi-claude-marketplace/shared/notification-dispatch.ts"
  - "extensions/pi-claude-marketplace/shared/notification-grammar.ts"
  - "extensions/pi-claude-marketplace/shared/notification-json.ts"
  - "extensions/pi-claude-marketplace/shared/notification-resolve.ts"
  - "extensions/pi-claude-marketplace/shared/notification-types.ts"
  - "extensions/pi-claude-marketplace/shared/notification-wire.ts"
  - "features/lib/pi-tui.ts"
  - "features/skill/fork.feature"
  - "features/slash-command/fork-background.feature"
  - "features/slash-command/fork.feature"
  - "features/step_definitions/skill/fork.steps.ts"
  - "test/edge/fork-wait-ui.test.ts"
  - "test/orchestrators/fork/run-fork.test.ts"
covered_digest: "v4:sha256:bf74d12a5db8a180f46bb3df84e84c7e3c97ed98df6ed72a6bfc05a77bf2075d"
behavior_unverified: 0
overrides_applied: 1
overrides:
  - must_have: "SC3 (HTYP-08), waiting lane: the same marker and notice"
    reason: "The maintainer accepts that the child of a waiting fork carries no marker and shows no notice. That child loads only fork-child.ts and has no start point for a fork, so the chain already ends at one level (D-RG6-06)."
    accepted_by: "acolomba"
    accepted_at: "2026-12-22T16:00:00Z"
re_verification:
  previous_status: human_needed
  previous_score: 6/8
  gaps_closed:
    - "In the terminal, a lone Escape stops a waiting typed fork, the footer says so, and the listener goes at every end"
    - "SC3 (HTYP-08), waiting lane: the same marker and notice (accepted by override)"
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "The hook half of HTYP-08: a child that a hook starts cannot start children without limit"
    addressed_in: "Phase 13"
    evidence: "Phase 6 notes in ROADMAP.md: 'Phase 13 applies the same marker to a child that a hook starts.'"
---

# Phase 6: Forked Skills Verification Report

**Phase Goal:** With pi-subagents loaded, a skill with `context: fork` runs its body in a child of the agent type that it names, in the background by default, or in the same run with `background: false`. A child that a skill starts cannot start further children without limit.
**Verified:** 2026-12-22, at commit d25d62d1
**Status:** passed
**Re-verification:** Yes. The report of 2026-12-18 was `human_needed`, 6/8, and later changes to covered files made it stale.

The goal holds in the code. Both human items of the first report are closed: a real-terminal scenario now proves Escape, and the maintainer's recorded override accepts the waiting lane. Phases 7 to 13 changed many shared files, and I found no regression of a Phase 6 truth.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (FMRUN-04): a `context: fork` skill runs its body as the task of a child of the agent type that `agent` names. The child runs in the background by default. With `background: false` the run waits for the result. | ✓ VERIFIED | `run` in `orchestrators/fork/run-fork.ts` picks the lane with `forkLane`, then takes `delegated` (waiting) or `launched` (background). The typed skill, the typed command, the model's read of `SKILL.md`, and `run_plugin_command` all reach the one runner that `index.ts` builds. `domain/fork-plan.ts` and `domain/fork-agent.ts` did not change since the first report. Scenarios: `features/skill/fork.feature` lines 7, 457, 619, 681, and 747, and both slash-command features. |
| 2 | SC2 (FMRUN-04): `Explore`, `Plan`, and `general-purpose` use the recorded mapping. Without pi-subagents the body runs in the main session and a notice says so. | ✓ VERIFIED | `domain/fork-agent.ts` and `orchestrators/fork/plugin-agent.ts` did not change. `not-loaded` still ends inline with the notice `ran in this session, not in a child.` Scenarios at lines 43, 212, 245, 281, and 651. `Plan` has unit tests only. |
| 3 | SC3 (HTYP-08), background lane: a child that a skill starts carries a marker, and a chain stops at the recorded depth limit with a notice. | ✓ VERIFIED | `run` reads `PI_SUBAGENT_CHILD` before anything else and emits nothing in a child. The child notice and the refusal of the fork's own skill are unchanged. The limit is one level (D-RG6-06). Scenarios at lines 181 and 570, and the `HTYP-08` unit cases. |
| 4 | SC3 (HTYP-08), waiting lane: the same marker and notice. | PASSED (override) | Override: The maintainer accepts that the child of a waiting fork carries no marker and shows no notice. That child loads only fork-child.ts and has no start point for a fork, so the chain already ends at one level (D-RG6-06). Accepted by acolomba on 2026-12-22T16:00:00Z (commit f9dcd86e, `06-UAT.md` test 2). The reason still holds: `fork-child.ts` did not change its two handlers and registers no fork start point. |
| 5 | SC4a: install no longer warns that `context`, `agent`, or `background` is dropped, and a plugin whose skills fork is marked when pi-subagents is missing. | ✓ VERIFIED | `UNHONORED_FIELDS` is now `paths` for a skill, and `hooks` and `paths` for a command (D-RG7-07, D-RG10-05). `needsPiSubagents` keeps `forkCount > 0` beside the new agent hook flags, and every call site still passes the count. Scenarios at lines 778, 803, and 829. |
| 6 | SC4b: each behavior has a cucumber scenario that fails without the change. | ✓ VERIFIED | The three feature files hold 33 scenario titles, and the new one has three examples. Every one passes in the full check of this commit. `06-VALIDATION.md` names the paths that have unit tests only, each with a reason. I did not repeat the red runs. |
| 7 | The fork's limits hold, and a fork never runs unlimited or under another agent. | ✓ VERIFIED | `fork-child.ts` is unchanged. `markWatch`, `launchRules`, the binding size limit, and `markForkBindingJudged` (last in the factory) are unchanged. The new hook guard uses the same launch registry under its own `pcm-hook-<uuid>` names, so it cannot take a fork's launch. Scenarios at lines 418, 493, 510, 528, 601, and 715. |
| 8 | In the terminal, a lone Escape stops a waiting typed fork, the footer says so, and the listener goes at every end. | ✓ VERIFIED | `features/skill/fork.feature:851`, a Scenario Outline with three examples, drives a real pseudoterminal. See the next section. |

**Score:** 8/8 truths verified (0 present, behavior-unverified; 1 by override)

### Does the Escape Scenario Prove Truth 8?

Yes. The scenario is in `features/skill/fork.feature`, not in `features/slash-command/fork.feature`. It runs Pi in a pseudoterminal (`features/lib/pi-tui.ts`) with the real pi-subagents.

- **The fork is really waiting.** The step continues only after the child's own `bash` tool creates `child-running`. That tool runs for up to 60 seconds.
- **The footer says so.** The screen must show `/skill:demo-fork runs in a child. Press Escape to stop it.`
- **Escape causes the end.** `[Request interrupted by user]` must show within 15 seconds, which is before the tool can end on its own.
- **The status goes.** The screen must no longer show `Press Escape to stop`.
- **The listener goes.** A second Escape must stop a normal Pi run and show `aborted`. If the listener stayed, it would consume that key and the step would time out.
- **All forms of the key work.** The examples send `ESC`, `ESC[27u` (Kitty protocol), and `ESC[27;1;27~` (modifyOtherKeys). Pi's own `matchesKey` accepts the same three.

The scenario reads only the interruption text on the screen. The unit case "an Escape during the wait stops the fork, which posts Claude Code's interruption as cancelled" proves the typed line in the same message. Unit cases also cover the other ends, a throw, and a double close.

### Regression Check of Phases 7 to 13

| Changed file | Change | Effect on Phase 6 |
| --- | --- | --- |
| `orchestrators/fork/run-fork.ts` | The skill's model goes into the child's definition (D-RG7-06) | None on the lane, the depth check, the limits, or the ends |
| `platform/subagent-bus.ts` | Running-run list, structured lane, and usage. Closing and cancelling now run once. | The text lane still sends its cancel and waits for the answer. Every runner path cancels before it closes. |
| `edge/fork-output.ts` | Message helpers are shared with the typed refusal | Same message type, text, status, and renderer |
| `edge/skill-aliases.ts`, `edge/skill-read.ts`, `edge/command-*.ts` | Run model and skill hooks | The fork branch still comes before the inline start. A fork starts no skill hook. |
| `orchestrators/skill-invocation.ts` | A model's read of a skill with `disable-model-invocation: true` starts no fork | Intended (D-RG8-06). A typed start still forks. |
| `edge/typed-refusal.ts` | A skill with `user-invocable: false` is refused before a fork | Intended (D-RG8-01) |
| `bridges/hooks/observed-subagent.ts` | Leaves out prompt and agent hooks for an observed child | Command and HTTP hooks of a fork still run |
| `domain/components/hooks/pi-subagents-need.ts` | Adds agent hook flags | The fork count still counts |

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | The hook half of HTYP-08: a child that a hook starts cannot start children without limit | Phase 13 | Now built: `bridges/hooks/agent-delegation.ts` sets `allowNestedSubagents: false`, and `hook-guard.ts` adds the rules `Agent` and `Workflow`. `13-VERIFICATION.md` judges it. |
| 2 | The rest of FMRUN-08 | Phase 17 | 06-08 closes only the part for `context`, `agent`, and `background`. |

The `model` field of a fork, deferred to Phase 7 in the first report, is now delivered (D-RG7-06).

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts

`verify.artifacts` passes for all ten plans (37 of 37).

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `domain/fork-plan.ts`, `domain/fork-agent.ts` | Fork frontmatter, lane, texts, agent mapping | ✓ VERIFIED | Unchanged since the first report |
| `platform/subagent-bus.ts` | Registration, delegation, spawn, async watch | ✓ VERIFIED | Extended. The fork's text lane keeps its behavior. |
| `orchestrators/fork/run-fork.ts`, `fork-launch.ts`, `plugin-agent.ts` | Runner, launch registry, agent resolution | ✓ VERIFIED | Wired in `index.ts` |
| `fork-child.ts` | The second entry | ✓ VERIFIED | An `entry` and a zone in `.fallowrc.json`. Not in `pi.extensions`. Ships through the `files` glob. |
| `edge/fork-output.ts`, `edge/fork-wait-ui.ts` | Result, notices, Escape | ✓ VERIFIED | `runTypedFork` opens the wait UI and closes it in a `finally` |
| `bridges/hooks/observed-subagent.ts` | Subagent events of a fork | ✓ VERIFIED | `createForkHookObserver` is the runner's hooks port |
| Three fork feature files | Scenarios | ✓ VERIFIED | 33 scenario titles |
| `docs/research/claude-forked-skills.md`, BACKLOG entries, D-RG6-01 to D-RG6-07 | Evidence and decisions | ✓ VERIFIED | Each found. Every fork scenario line that the docs cite is a scenario title. |

### Key Link Verification

`verify.key-links` reports 2 of 30 links as verified. The other 28 are false negatives: the tool looks for the full repository path in the source, and these files use relative imports. I checked the links by their imports and calls instead.

| From | To | Via | Status |
| --- | --- | --- | --- |
| `edge/skill-aliases.ts`, `edge/command-invocation.ts` | `edge/fork-output.ts` | `runTypedFork` | WIRED |
| `edge/skill-read.ts`, `edge/command-tool.ts` | `run-fork.ts` | `forks.run` with the stop signal | WIRED |
| `edge/fork-output.ts` | `fork-wait-ui.ts`, `notification-dispatch.ts` | `openForkWaitUi`, `notifyForkResult` | WIRED |
| `run-fork.ts` | `subagent-bus.ts`, `fork-launch.ts`, `plugin-agent.ts` | register, delegate, spawn, watch, bindings, launch, agent | WIRED |
| `index.ts` | fork modules | `registerForkOutput`, `createForkHookObserver`, `readForkBinding`, `withForkRules`, `markForkBindingJudged` | WIRED |
| `fork-child.ts` | `edge/run-settings.ts`, `fork-launch.ts` | `judgedToolCall`, `readForkBinding`, `forkBindingJudged`, `markForkLaunchLoaded` | WIRED |
| `subagent-lifecycle.ts` | `observed-subagent.ts` | `runObservedSubagentStop` | WIRED |
| Staging results and records | `needsPiSubagents` | `forkCount` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| Fork result message | `end.text` | pi-subagents' delegation response | Yes | ✓ FLOWING |
| Background launch line | `asyncId` | pi-subagents' spawn reply | Yes | ✓ FLOWING |
| Child's limits | `rules` | The skill's `disallowed-tools` and the open run's limits | Yes | ✓ FLOWING |
| Child's model | `start.model` | Pi's model registry | Yes | ✓ FLOWING |
| `forkCount` | Staging results | Stage code of skills and commands | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Full check of d25d62d1 | `npm run check`, started by the orchestrator, read from `.gsd/check-d25d62d1.log` | Static checks passed. Adapter: 3179 of 3179 scenarios. Builtin: 262 of 262. The direct coverage report was merged (477 records). No failure line in the log. | ✓ PASS |
| Escape in a real terminal | `npm run test:cucumber:profile -- --profile adapter features/skill/fork.feature --name "Escape stops a waiting typed fork"` | 3 scenarios passed, exit 0 | ✓ PASS |
| Fork units and changed neighbors | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` over 18 test files | 741 pass, 0 fail, 0 skipped | ✓ PASS |

The log does not record the exit code of `npm run check`. The last step reached its end, and the steps are chained with `&&`.

### Probe Execution

Step 7c: SKIPPED. The plans declare no probe script.

### Prohibitions

Every prohibition in the plans is test-tier, and each has tests that pass in the runs above. They cover the limits, the depth marker, the output channel, the launch registry, the bindings, and the Escape listener. `STATE_SCHEMA_VERSION` is still 4.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
| --- | --- | --- | --- |
| FMRUN-04 | 06-01 to 06-10 | ✓ SATISFIED | Truths 1, 2, 5, 7, and 8 |
| HTYP-08 | 06-01, 06-05, 06-06, 06-09 | ✓ SATISFIED for a child that a skill starts, with the accepted waiting-lane difference | Truths 3 and 4. Phase 13 holds the hook half. |

REQUIREMENTS.md maps both IDs to Phase 6 and no other. No orphan.

### Decision Coverage

Not evaluated. The gate could not parse the decisions block of `06-CONTEXT.md` (`could-not-parse`). This is a warning only and changes no status.

### Anti-Patterns Found

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| `06-VALIDATION.md` lines 62 and 138 | The row of 06-07-T2 and the audit note of 2026-12-18 still say that Escape has no scenario. Line 101 is correct. | ℹ️ Info | Record only |
| `06-SECURITY.md` lines 29 and 74 | Says "the lone Escape byte". The code now accepts three forms of the key. | ℹ️ Info | Record only. The mitigation still holds, because other keys pass on. |

I found no `TBD`, `FIXME`, or `XXX` in `extensions/`, `features/`, or `test/`, and no skipped or `only` test.

### Named Limits (not gaps)

The skills guide and D-RG6-02 to D-RG6-04 name these limits, and none of them breaks a criterion: three places where a fork's limits can fail to hold, no time limit for a typed wait, no stop of a typed wait in RPC mode, no main `Stop` after a waiting typed fork, a second start after `/reload` that does not wait, no visible result in print mode, and no plugin hook or plugin MCP tool in a waiting child (FGCHILDHOOK-01).

### Human Verification Required

None. No plan holds a deferred `<human-check>` block.

### Gaps Summary

There is no gap.

---

_Verified: 2026-12-22_
_Verifier: Claude (gsd-verifier)_
