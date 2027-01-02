---
phase: 13-model-message-and-worktree-hooks
verified: 2027-01-02T04:40:37Z
status: human_needed
score: 4/4 roadmap criteria verified
covered_files: [
  ".planning/phases/13-model-message-and-worktree-hooks/13-01-PLAN.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-01-SUMMARY.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-02-PLAN.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-02-SUMMARY.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-03-PLAN.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-03-SUMMARY.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-04-PLAN.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-04-SUMMARY.md",
  "docs/hooks-compatibility.md",
  "docs/parity/README.md",
  "docs/parity/hook-events.md",
  "docs/parity/hook-input-other-events.md",
  "docs/parity/hook-matchers.md",
  "docs/parity/hook-output.md",
  "docs/parity/hook-running.md",
  "docs/parity/skills.md",
  "extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/model-switch-decision.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/payloads/pre-model-switch.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/payloads/worktree-create.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/timeout.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts",
  "extensions/pi-claude-marketplace/domain/components/hook-events.ts",
  "extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts",
  "extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts",
  "extensions/pi-claude-marketplace/domain/components/hooks/partition.ts",
  "extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts",
  "extensions/pi-claude-marketplace/edge/run-settings.ts",
  "extensions/pi-claude-marketplace/index.ts",
  "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts",
  "extensions/pi-claude-marketplace/shared/concerns/hooks.ts",
  "features/hook/configuration.feature",
  "features/hook/file-events.feature",
  "features/hook/interrupt.feature",
  "features/hook/model-switch.feature",
  "features/hook/permission-requests.feature",
  "features/hook/post-tool-batch.feature",
  "features/hook/worktree-create.feature",
  "features/lib/upstream/subagents.ts",
  "features/plugin/tui/install-partial.feature",
  "features/skill/hooks.feature",
  "features/step_definitions/hook/file-events.steps.ts",
  "features/step_definitions/hook/runs.steps.ts",
  "features/step_definitions/hook/worktree-create.steps.ts",
  "features/step_definitions/model.steps.ts",
  "parity/hook-events.json",
  "parity/hook-input-other-events.json",
  "parity/hook-matchers.json",
  "parity/hook-output.json",
  "parity/hook-running.json",
  "parity/skills.json",
  "test/architecture/closed-set-enrollment.test.ts",
  "test/architecture/hooks-translators.test.ts",
  "test/bridges/hooks/async-rewake/rewake-text.test.ts",
  "test/bridges/hooks/dispatch-exec.test.ts",
  "test/bridges/hooks/dispatch.test.ts",
  "test/bridges/hooks/ended-result.test.ts",
  "test/bridges/hooks/event-router.test.ts",
  "test/bridges/hooks/exec-result.test.ts",
  "test/bridges/hooks/hook-payload.test.ts",
  "test/bridges/hooks/if-field/index.test.ts",
  "test/bridges/hooks/mcp-tool-exec.test.ts",
  "test/bridges/hooks/model-switch-decision.test.ts",
  "test/bridges/hooks/model-switch.test.ts",
  "test/bridges/hooks/payloads/pre-model-switch.test.ts",
  "test/bridges/hooks/payloads/worktree-create.test.ts",
  "test/bridges/hooks/timeout.test.ts",
  "test/bridges/hooks/wire-protocol.test.ts",
  "test/bridges/hooks/worktree-create.test.ts",
  "test/domain/components/hook-events.test.ts",
  "test/domain/components/hooks/handler-types.test.ts",
  "test/domain/components/hooks/hook-output.test.ts",
  "test/domain/hooks-resolution.test.ts",
  "test/domain/plugin-resolver.test.ts",
  "test/domain/skill-hooks-resolution.test.ts",
  "test/edge/run-settings.test.ts",
  "test/index.test.ts",
  "test/orchestrators/agent-models/agent-start.test.ts",
  "test/orchestrators/plugin/info.test.ts",
  "test/shared/concerns/hooks.test.ts"
]
covered_digest: "v5:sha256:81a77c41f4c12c3ba1e0f647713d6138db211969e838b8aeb9ff3e66e4b0efc4"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: Review the retry policy for two synchronous once WorktreeCreate hooks when only one returns a valid directory.
    expected: The failed launch retains both hooks. On a successful retry, the first directory in registration order wins and both hooks are consumed.
    why_human: Retaining both preserves registration order on retry and can repeat side effects of the hook that already returned a valid directory. The maintainer must decide whether to accept that trade-off.
  - test: Review direct worktree calls that specify options.baseRef.
    expected: pi-subagents receives the original request and chooses the requested revision through its native worktree setup.
    why_human: Retaining native revision selection bypasses WorktreeCreate for the call. The maintainer must confirm this behavior for explicit base revisions.
---

# Phase 13 Model, Message, and Worktree Hooks Verification

**Status** · `human_needed`. The four roadmap criteria have evidence on the candidate. Two worktree policy decisions remain with the maintainer.

**Phase goal** · Run the remaining hook events Pi can carry and let active skills use the events this milestone added.

**Verified commit** · `a236bf97da37f14a37e755394409160da794d961` on `features/gaps17`, Marbles, with Node 24.15.0 and initialized dependencies. The checkout was clean at inspection before the orchestrator's planning updates. Inputs outside planning Markdown match the tested commit.

## Goal achievement

| Roadmap criterion | Verdict | Evidence |
| --- | --- | --- |
| 1. A refused model switch restores the former session model, shows the reason, and retains any default Pi already saved. | VERIFIED within D-CPL13-01 | Pi's `model_select` reaches `modelSelectHandlerFor`. The bridge matches the requested model, waits for the decision and uses `pi.setModel` to reverse a current refusal. `model-switch.feature:40` asserts the refusal text, the active model and the model on the next real request in RPC. The terminal confirmation and timeout scenarios cover the other decision paths. `13-MODEL-TRIAL.md` documents the explicit-save outcome. |
| 2. MessageDisplay changes the view while preserving model input, or the failed trial's gap is recorded. | VERIFIED for the ledger fallback | `parity/hook-events.json:142` records the Pi gap and D-CPL13-02. The display trial and compatibility guide identify early display, ambiguity between equal blocks and the print path. `MessageDisplay` remains skipped and PHEV-08 stays unchecked. |
| 3. An eligible direct local plugin subagent uses the hook-selected worktree, and a failed creator stops the launch. | VERIFIED within D-CPL13-04 and D-CPL13-05 | `worktree-create.feature:20`, `:39` and `:62` exercise command and HTTP directory selection and a failed launch. The scenario at `:108` verifies retry after an invalid path. Paired tests cover ordered selection, invalid siblings, background observers, stale generations and placement changes. The two candidate policies below remain under review. |
| 4. A hook from active skill frontmatter runs for every event added in Phases 9, 10, 12 and 13. | VERIFIED | The combined router admits 23 events. Eight additions reach active skills. The focused feature run passed the seven files listed below, and their assertions check event delivery, activation boundaries and retry where applicable. |

## Artifacts, wiring and data flow

| Artifact | Entry point and observed data path |
| --- | --- |
| `bridges/hooks/model-switch.ts`, `model-switch-decision.ts` and `payloads/pre-model-switch.ts` | `event-router.ts:2664` binds Pi's live model selection. The target, prior model and available session measurements populate hook stdin. The pre-switch outcome controls the rollback and user notice. The bridge suppresses its own reversal and starts PostModelSwitch only for a switch that stands. If restoration fails, the bridge names the failure and observes the surviving switch. Pi checks model credentials asynchronously. A later selection during that host call can still race the reversal. D-CPL13-01 leaves prior host writes and session history intact. |
| `bridges/hooks/worktree-create.ts`, `payloads/worktree-create.ts`, `wire-protocol.ts` and `orchestrators/agent-models/agent-start.ts` | `index.ts:948` registers the worktree handler after the tool and agent guard. `event-router.ts:2499` marks a verified companion call after PreToolUse. At `:2694` the second handler checks its placement and trusts the replacement only when the same installed local plugin agent resolves at the source and selected directory. Hook output supplies the path. Synchronous outputs are validated before the handler updates the actual tool input's `cwd` and `worktree`. Background hook commands have no path vote. |
| `domain/components/hook-events.ts`, `domain/skill-hooks-resolution.ts` and `bridges/hooks/event-router.ts` | Skill activation starts the eligible frontmatter hooks and rebuilds the shared routing table. The event's live payload flows through the matching bucket with the skill environment. The feature scenarios use independent expected paths, model calls, notices and recorded hook inputs. |
| `parity/hook-events.json`, `parity/skills.json` and `docs/hooks-compatibility.md` | The ledger and guide record the display skip, saved-default limit, direct worktree scope, workflow deferral and active-skill events. These records have no runtime data source. |

Plans 13-01 through 13-04 declare requirements without frontmatter artifact or key-link lists. The table traces the runtime entry points and links manually. The earlier `13-INDEPENDENT-VERIFICATION.md` covers trials and direct launches at an earlier commit. This is the initial phase-level report for the combined candidate.

### Active skill evidence

| Event | Scenario evidence under `features/hook/` |
| --- | --- |
| PermissionRequest and Interrupt | `permission-requests.feature:173` checks the active skill's denial and resulting system Interrupt. `interrupt.feature:28` checks the 30-second deadline. |
| PostToolBatch | `post-tool-batch.feature:77` checks the active skill's completed batch. |
| FileChanged | `file-events.feature:187` checks matching edits after activation. |
| InstructionsLoaded | `file-events.feature:210` checks compaction without replay of session start. |
| PreSkillShellCommand | `skill-shell.feature:156` checks expansion on a later invocation of the skill. |
| PreModelSwitch | `model-switch.feature:1076` checks that an unanswered confirmation retains the once guard. `:1102` checks the 30-second deadline. |
| WorktreeCreate | `worktree-create.feature:108` checks refusal of an inaccessible directory and a successful retry using the active skill's directory. |

## Saved behavioral checks

Both runs used the shared Marbles lock on the candidate. The verifier inspected their logs and the assertion bodies. The requested verification used those completed runs.

| Command | Evidence | Result |
| --- | --- | --- |
| `npm run check` | `tmp/phase13-full.log` | Exit 0. Static checks, integration and direct coverage passed with 668 direct records. Adapter seed 271669 passed 5,544 scenarios with five Windows-only skips in `shells.feature`. Builtin seed 622683 passed all 402 scenarios. |
| `npm run test:cucumber:profile -- --profile adapter` with `file-events`, `interrupt`, `model-switch`, `permission-requests`, `post-tool-batch`, `skill-shell` and `worktree-create` | `tmp/skill13-final-focus.log` | Exit 0. Seed 112480 passed all 83 scenarios and 1,221 steps. |

The plan declares no shell probes or deferred human-check blocks. Paired tests assert final state, exact paths, rejection and retry. The changed runtime cohort has no unresolved debt markers, stub handlers or disabled assertions that are the sole evidence of a requirement.

## Requirements and decisions

| Requirement | Source plans | Disposition |
| --- | --- | --- |
| PHEV-06 | 13-01, 13-03, 13-04 | Satisfied within D-CPL13-01. Session restoration and the refusal are covered. Pi can persist an explicit default before the notification. |
| PHEV-08 | 13-01 | Skipped by D-CPL13-02. The ledger fallback is verified and the implementation remains unchecked. |
| PHEV-11 | 13-01, 13-02 | Direct local behavior is verified under D-CPL13-04 and D-CPL13-05. Workflow support remains deferred under D-CPL13-03 and WFWORKTREE-01, so the full requirement remains unchecked. |
| PHEV-13 | 13-04 | Satisfied for all eight newly admitted events, with `Notification` already supported and excluded from the new-event list. |

No Phase 13 requirement is missing from the plans. GSD's context decision query found no entries in its expected format. The five recorded project decisions were checked directly against code, the ledger and the trial records.

## Maintainer review required

1. **Retention of synchronous once hooks after a failed worktree launch.** `worktree-create.test.ts:260` verifies that a valid first hook and an invalid second hook remain armed. After the second path becomes valid, the first directory still wins and both hooks are consumed. Confirm whether preserving selection order justifies repeating the first hook's side effects.
2. **Explicit base revisions.** `worktree-create.ts:39` excludes calls with `options.baseRef`. `worktree-create.test.ts:69` asserts that the original call passes through without replacement. The companion's native path can honor the requested revision because the hook protocol carries only a name and the session fields. Confirm that these calls should bypass the installed creator.
