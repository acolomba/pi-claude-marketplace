---
phase: 13-model-message-and-worktree-hooks
scope: Independent trials and direct local worktree requests through 50c453d1
verified: 2027-01-01T20:26:01Z
status: gaps_found
score: 4/4 direct foreground scenarios verified
behavior_unverified: 0
overrides_applied: 0
covered_files: [
  ".planning/phases/13-model-message-and-worktree-hooks/13-01-PLAN.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-01-SUMMARY.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-02-PLAN.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-CONTEXT.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-DISCUSSION-LOG.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-DYNAMIC-TRIAL.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-MESSAGE-TRIAL.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-MODEL-TRIAL.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-REVIEW.md",
  ".planning/phases/13-model-message-and-worktree-hooks/13-WORKTREE-TRIAL.md",
  ".planning/upstream/pi-dynamic-workflows-worktree-create.md",
  ".planning/upstream/pi-subagents-worktree-create.md",
  "docs/hooks-compatibility.md",
  "docs/parity/README.md",
  "docs/parity/hook-events.md",
  "docs/parity/hook-input-other-events.md",
  "docs/parity/hook-output.md",
  "docs/parity/hook-running.md",
  "extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/payloads/worktree-create.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/timeout.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts",
  "extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts",
  "extensions/pi-claude-marketplace/domain/components/hook-events.ts",
  "extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts",
  "extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts",
  "extensions/pi-claude-marketplace/index.ts",
  "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts",
  "extensions/pi-claude-marketplace/shared/concerns/hooks.ts",
  "features/hook/worktree-create.feature",
  "features/lib/upstream/subagents.ts",
  "features/step_definitions/hook/worktree-create.steps.ts",
  "parity/hook-events.json",
  "parity/hook-input-other-events.json",
  "parity/hook-output.json",
  "parity/hook-running.json",
  "test/architecture/closed-set-enrollment.test.ts",
  "test/architecture/hooks-translators.test.ts",
  "test/bridges/hooks/event-router.test.ts",
  "test/bridges/hooks/exec-result.test.ts",
  "test/bridges/hooks/hook-payload.test.ts",
  "test/bridges/hooks/mcp-tool-exec.test.ts",
  "test/bridges/hooks/payloads/worktree-create.test.ts",
  "test/bridges/hooks/wire-protocol.test.ts",
  "test/bridges/hooks/worktree-create.test.ts",
  "test/domain/components/hook-events.test.ts",
  "test/domain/components/hooks/handler-types.test.ts",
  "test/domain/components/hooks/hook-output.test.ts",
  "test/index.test.ts",
  "test/orchestrators/agent-models/agent-start.test.ts",
  "test/shared/concerns/hooks.test.ts"
]
covered_digest: "v5:sha256:16969611c67147c02caedfd97177fc625cca603872c05bcc180f48c4d20640ae"
gaps:
  - truth: A refusal restores the prior model and preserves the saved default.
    status: failed
    reason: Pi saves before selection notification. The reverse selection changes the session only.
    artifacts:
      - path: parity/hook-events.json
        issue: PreModelSwitch is open under PHEV-06.
    missing:
      - Review explicit saves, unavailable credentials, confirmation and reason delivery.
  - truth: MessageDisplay changes only the user's view or the ledger records the failed trial's limits.
    status: partial
    reason: The trial shows potential early raw text, ambiguous equal blocks and a separate print path.
    artifacts:
      - path: parity/hook-events.json
        issue: PHEV-08 remains open pending the display decision.
    missing:
      - Review the supported surfaces and record the resulting gaps in the ledger.
  - truth: Workflow agents use the hook-selected folder or stop on failure.
    status: partial
    reason: The launch offer ignored the changed cwd and a live callback does not survive JSON persistence.
    artifacts:
      - path: extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts
        issue: Only direct local requests are eligible.
    missing:
      - Decide which workflow launch and resume paths to support before closing PHEV-11.
  - truth: Every new event runs from active skill frontmatter.
    status: partial
    reason: The shared event matrix awaits Phases 9, 10 and 12.
    artifacts:
      - path: features/hook/worktree-create.feature
        issue: The skill case checks denial of Agent. It does not install a skill-owned worktree hook.
    missing:
      - Plan and verify the combined PHEV-13 matrix after integration.
behavior_unverified_items: []
---

# Phase 13 independent verification

**The four direct foreground scenarios pass. Final phase verification remains on hold.** This worksheet covers plans 13-01 and 13-02 through `50c453d1`. It closes no requirement. The score counts the four scenarios only.

Marbles, `features/gaps17`, Node v26.13.1, Pi 1.11.0, pi-subagents 0.91.0 and pi-dynamic-workflows 3.15.0. The workspace root and `node_modules/.init-done` matched the assignment. The tracked inputs matched the commit. Only planning Markdown was untracked at inspection.

## Direct requests

| Observable result | Status | Evidence in features/hook/worktree-create.feature |
| --- | --- | --- |
| A command selects the child's folder | VERIFIED | The recorder sees one WorktreeCreate request with a generated name. Model call 3 contains the child's Bash result ending in /review. |
| HTTP selects the child's folder | VERIFIED | The server returns relative review with continue false. Call 4 contains the child's absolute pwd under the project. |
| A failing command prevents launch | VERIFIED | Exit 1 prints a usable directory anyway. The complete two-call transcript contains the parent's error with stderr and no child turn. |
| A skill's Agent denial prevents creation | VERIFIED | The parent receives the permission refusal and the hook recorder stays empty. |

### Direct background launches

After the initial review the parent ran an installed-plugin check at `50c453d1` with the builtin profile, the realStarts fixture, pi-subagents and the loopback provider. The fixture published a WorktreeCreate command and a plugin reviewer with Bash. A parent Bash call made `chosen/marker` with text `actual-hook`. A direct call with both async and worktree true asked the child to run `pwd -P; cat marker`.

- The hook printed `chosen` and exited 0. The two child model requests included a tool result ending in `/project/chosen` and the exact marker.
- The hook printed the same path but exited 1 with stderr `rejected by creator`. The parent received the hook error and no child request reached the provider.

Both assertions passed in the isolated Pi home. The local command was `node --import "$PWD/scripts/isolated-pi-home.mjs" tmp/installed-worktree.mjs` and its exit code was 0.

### Wiring and data flow

- `index.ts:930-931` registers creation after agent checks. Pi's `dist/core/extensions/runner.js:972-986` awaits handlers on the same event and returns on a block. `event-router.ts:2427-2445,2607-2653` ties the two handlers together by event identity, checks companion ownership and refuses stale generations.
- `agent-start.ts:435-490` checks installed agent identity, runner, settings and machine pins. Unknown original placement stays with the companion. A different agent in the chosen folder blocks the call. The explicit local direct request must have `worktree: true`. Tasks, chains, machine overrides and restricted agent scopes are excluded.
- `payloads/worktree-create.ts:4-21` combines the generated name with session data. `dispatch.ts:598-610` runs matching handlers. `wire-protocol.ts:109-111,148-163,406-409` reads a successful command's final nonblank line or the structured path. `worktree-create.ts:53-142` checks access and directory type, then assigns the absolute cwd and clears native worktree creation. The bridge leaves folder creation and cleanup to the hook.
- Multiple synchronous results currently use the first directory in routing order and any invalid synchronous result vetoes the launch. Background observer commands contribute no path. The paired tests exercise these choices. Multiple-answer policy still needs review.

### Test quality and checks

| Evidence | Result |
| --- | --- |
| `tmp/commit3.log` | The staged `npm run check:commit` passed and the commit succeeded. The later message-hook skip is separate. |
| `tmp/focus-final.log` | The saved `npm run test:cucumber:profile -- --profile adapter` run selected worktree-create, agent-tool, handler-types and run-tool-limits. All 108 scenarios and 1,583 steps passed with seed 68373. |
| Unit and feature audit | The worktree, wire, router and agent-start tests assert exact values, mutation, rejection, placement and reload behavior. The feature compares independent expected paths and transcripts. No disabled tests or circular expected data found in the changed cases. |
| Static checks | Both plans lack artifact and key-link lists, so both GSD queries returned 66 for each plan. The manual trace above covers those links. No declared shell probes, deferred human-check blocks, unresolved debt markers or stubs found. The model trial uses X characters as a mktemp template. |

The parent verified the same implementation with Node 24.15.0 and an 8 GiB Node heap. The combined-tree check and all 108 focused scenarios passed under the Marbles lock. See 13-02-SUMMARY.md for the Node 26 fixture failure and retry. The phase-end check remains outstanding.

## Trial evidence and open scope

| Requirement | Evidence and remaining work |
| --- | --- |
| PHEV-06, plan 13-01 | The model harness checks the live session, persisted settings and history separately. Pi's agent-session.js lines 2204–2293 save before emitting selection. The trial reports the former session model restored while an explicit save persists. Review the rollback limits and user-facing refusal. |
| PHEV-08, plan 13-01 | The PTY harness compares saved content with the next request. Pi renders trimmed blocks separately and print-mode.js lines 117–130 write stored text directly. The reported first-paint timing and repeated-block ambiguity need a display decision. The timing was not remeasured. |
| PHEV-11, plans 13-01 and 13-02 | Raw trial records in tmp/worktree-trial/events-129823.json and events-137783.json show foreground and background canaries in the chosen folders and no child calls for both refusals. The installed background cases above also passed. |
| PHEV-11 workflow portion | Changing only the launch offer left the child in the project without the canary. The link experiment and live dynamic callback were prototypes. The dynamic trial records callback loss across persisted resume. The workflow row remains open. |
| PHEV-13 | Neither independent plan claims this phase requirement. The shared skill matrix is explicitly held for Phases 9, 10 and 12. Verify active and inactive skills on the combined tree. |

The trial harnesses and installed host code support these limitations. Raw model and terminal runs were unavailable for independent replay from logs. The workflow and model/display decisions remain with the user. Phase 15 consumes the worktree event and does not take over the Phase 13 gaps. No Pi or companion changes, overrides, or phase-state updates were made.

## Display decision

On Marbles at `0eb1ee13987eb80697e9756d991cef1c470d5d9a`, Node 24.15.0, the parity and commit checks passed. The shared lock covered the combined check (`npm run check:merge`, 647 direct records) and the adapter profile for features/hook/configuration.feature (35 scenarios, 387 steps, seed 550316). Both exited 0. The 11 MessageDisplay rows record two Pi gaps and nine deferred protocol details under D-CPL13-02. No display implementation is claimed.

## Workflow decision

On Marbles at `73e3c0a31f5a4d86a777d73eaff3ae370d2b9222`, Node 24.15.0, the commit and parity checks passed. Under the shared lock, `npm run check:merge` passed with 647 direct coverage records. The adapter profile then passed features/hook/worktree-create.feature and features/workflow/agent-steps.feature (14 scenarios, 213 steps, seed 690649). Both exited 0. Workflow agents continue to use native isolation. The companion investigation is open as WFWORKTREE-01.

## Reviewed direct worktree scope

On Marbles at `f8dbc7b89b12e3a86426f08ab8ec293529979b7f`, Node 24.15.0, commit and parity checks passed. Under the shared lock, `npm run check:merge` passed with 647 direct coverage records. The adapter profile then passed worktree-create, agent-tool, configuration and workflow/agent-steps (70 scenarios, 920 steps, seed 776616). Both exited 0. D-CPL13-04 and D-CPL13-05 preserve the verified runtime behavior.

## Integration hold

The Phase 9 additions and verified Phase 10 branch are absent from this tree. The Phase 12 verification record on features/gaps16 still holds PHEV-07 for integration. Keep the shared Interrupt timeout row and skill matrix open. After the prerequisites land, check each event's enrollment, matcher and child policy, run the skill scenarios and complete the locked phase check before final verification. No ready marker was written.
