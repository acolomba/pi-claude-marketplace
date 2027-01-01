---
phase: 10-shell-environment-and-watch-hooks
verified: 2027-01-01T23:00:04Z
status: gaps_found
score: 16/17 must-haves verified
covered_files: [".planning/phases/10-shell-environment-and-watch-hooks/10-01-PLAN.md",".planning/phases/10-shell-environment-and-watch-hooks/10-01-SUMMARY.md",".planning/phases/10-shell-environment-and-watch-hooks/10-02-PLAN.md",".planning/phases/10-shell-environment-and-watch-hooks/10-02-SUMMARY.md",".planning/phases/10-shell-environment-and-watch-hooks/10-03-PLAN.md",".planning/phases/10-shell-environment-and-watch-hooks/10-03-SUMMARY.md",".planning/phases/10-shell-environment-and-watch-hooks/10-04-PLAN.md",".planning/phases/10-shell-environment-and-watch-hooks/10-04-SUMMARY.md",".planning/phases/10-shell-environment-and-watch-hooks/10-05-PLAN.md",".planning/phases/10-shell-environment-and-watch-hooks/10-05-SUMMARY.md","docs/env-vars.md","docs/hooks-compatibility.md","docs/parity/README.md","docs/parity/hook-events.md","docs/parity/hook-handlers.md","docs/parity/hook-input-other-events.md","docs/parity/hook-matchers.md","docs/parity/hook-output.md","docs/parity/hook-running.md","extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts","extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/file-events.ts","extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-shell.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/file-changed.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/instructions-loaded.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts","extensions/pi-claude-marketplace/bridges/hooks/timeout.ts","extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts","extensions/pi-claude-marketplace/domain/components/hook-events.ts","extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts","extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts","extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts","extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts","extensions/pi-claude-marketplace/domain/components/hooks/partition.ts","extensions/pi-claude-marketplace/platform/hook-watcher.ts","extensions/pi-claude-marketplace/shared/concerns/hooks.ts","features/hook/async.feature","features/hook/configuration.feature","features/hook/file-events.feature","features/hook/shells.feature","features/step_definitions/hook/file-events.steps.ts","parity/hook-events.json","parity/hook-handlers.json","parity/hook-input-other-events.json","parity/hook-matchers.json","parity/hook-output.json","parity/hook-running.json","scripts/claude-code-release.json","test/architecture/closed-set-enrollment.test.ts","test/architecture/hooks-translators.test.ts","test/bridges/hooks/async-rewake/registry.test.ts","test/bridges/hooks/async-rewake/rewake-text.test.ts","test/bridges/hooks/dispatch-exec.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/ended-result.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/file-events.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-env.test.ts","test/bridges/hooks/hook-payload.test.ts","test/bridges/hooks/hook-shell.test.ts","test/bridges/hooks/http-exec.test.ts","test/bridges/hooks/mcp-tool-exec.test.ts","test/bridges/hooks/payloads/file-changed.test.ts","test/bridges/hooks/payloads/instructions-loaded.test.ts","test/bridges/hooks/spawn-helpers.test.ts","test/bridges/hooks/timeout.test.ts","test/bridges/hooks/wire-protocol.test.ts","test/domain/components/hook-events.test.ts","test/domain/components/hooks/handler-types.test.ts","test/domain/components/hooks/hook-output.test.ts","test/domain/components/hooks/matcher.test.ts","test/domain/components/hooks/partition.test.ts","test/platform/hook-watcher.test.ts","test/shared/concerns/hooks.test.ts"]
covered_digest: "v5:sha256:c65d401da907f7fed09c9389bf2fc3a8ff2fdde14fb1225f73d9756e2348e1ac"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
gaps:
  - truth: "A ConfigChange hook runs when one of Pi's settings files changes (PHEV-05, roadmap criterion 4)."
    status: failed
    reason: "The maintainer decision on sources and veto behavior is pending. ConfigChange appears in the known vocabulary only. No route delivers settings changes."
    artifacts:
      - path: "extensions/pi-claude-marketplace/domain/components/hook-events.ts"
        issue: "No admission or source matcher for ConfigChange."
      - path: "extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts"
        issue: "No ConfigChange translator for source and file_path."
      - path: "extensions/pi-claude-marketplace/bridges/hooks/file-events.ts"
        issue: "No settings observation or ConfigChange dispatch."
      - path: "parity/hook-events.json"
        issue: "The event and five related PHEV-05 ledger rows remain open."
    missing:
      - "Obtain the maintainer decision on which settings and resource paths qualify and what a blocking reply can affect. Preserve explicit reload and autoapply while the decision is pending."
      - "Plan the approved event contract, trusted observation, dispatch, exit handling, scenarios and ledger evidence. Record any approved Pi limitations."
---

# Phase 10 verification — Shell Environment and Watch Hooks

**Blocked by PHEV-05.** The goal is to run hooks on loaded instructions, changed files and changed settings, and give eligible hooks their environment file while preserving native shell tools. The extension still has no way to deliver `ConfigChange`. The roadmap assigns this outcome to Phase 10. No later phase explicitly assumes it.

Initial verification at 2027-01-01T23:00:04Z on Marbles, `features/gaps15`. The implementation is `d59a403c`, including the Phase 9 merge at `beab967e`. The subsequent `d015462e` changes only phase records. No previous verification or override existed. Validation already records `nyquist_compliant: false`. The parent owns the full check and all test execution. This report makes no claim that the phase gate passed.

## Goal achievement

### Observable truths

The score counts the two independent parts of roadmap criterion 4 separately. It merges duplicate plan criteria into the roadmap rows. The first six rows cover all five roadmap criteria. The remaining rows cover additional plan obligations.

| ID | Observable truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | Eligible SessionStart and FileChanged commands get CLAUDE_ENV_FILE. PowerShell gets none, including implicit fallback. Native import limits are recorded. | VERIFIED | `hook-shell.ts:104–139`, `hook-env.ts:167–201`, both launch matrices, `file-events.feature:12`, `shells.feature:112`, `parity/hook-handlers.json:396–466`. Windows fallback uses an injected host. |
| SC2 | The ledger explains why native Bash cannot receive the three hook variables through Pi's API. | VERIFIED | `parity/hook-handlers.json:40–53` names the variables and the missing per-call API. D-CPL10-02 records the tool registration and permission conflicts. |
| SC3 | Each selected instruction file is reported once at startup and again after successful compaction, with path and reason. | VERIFIED | D-CPL10-03 defines startup as the first agent run. `event-router.ts:491,2060` and `file-events.ts:159–205` use the selected paths, deduplicate and queue early compactions. The two instruction scenarios check two prompts, fabricated text, both paths and the compact replay. No prompt means no startup report. |
| SC4a | FileChanged observes additions, changes and removals and lets a hook replace the watch list. | VERIFIED | `hook-watcher.ts:136–169`, `file-events.ts:115–156` and the first three file scenarios exercise external writes, atomic replacement, unlink and switching targets. See the empty-list qualification below. |
| SC4b | ConfigChange runs when a Pi settings file changes. | **FAILED — BLOCKER** | The sole production reference is `domain/components/hooks/claude-hook-events.ts:32`. Admission, matching, translation, observation and dispatch are absent. All six ledger rows remain open. |
| SC5 | Setup is declined and Pi's CLI remains unchanged. | VERIFIED | D-CPL10-01 covers seven declined rows. No startup substitute or flag registration appears in the Phase 9 to 10 diff. |
| 01a | File matchers test the basename. | VERIFIED | `file-events.ts:140` passes `path.basename(file)` to the matcher. The external edit hits `notes` and excludes `revision`. |
| 01b | Instruction matchers test the load reason. | VERIFIED | `hook-events.ts:325–330,400–401`, `file-events.ts:173` and the two reason-specific scenario tables. |
| 01c | Hooks receive absolute paths and event-specific fields. | VERIFIED | Both payload translators construct only the envelope and event metadata. The recorder checks event name, session, cwd, transcript and projected fields. |
| 02a | Existing files cause no initial event. | VERIFIED | `hook-watcher.ts:137–165` compares a previous revision only after a baseline. The first scenario starts with an existing file and asserts only one change. |
| 02b | Observation survives replacement and recreation. | VERIFIED | `hook-watcher.test.ts:155,186,222` exercises replacement, removal, recreation and silent ancestor moves. The public scenario also replaces the watched name and then removes it. |
| 02c | Closing retires callbacks, pending timers and handles. | VERIFIED | `hook-watcher.ts:105–110,206–213` and the queued-callback case at `hook-watcher.test.ts:315` check stale notifications and zero remaining subscriptions after a clock advance. |
| 03a | Environment file sharing is confined to one scope and session. | VERIFIED | `hook-env.ts:185–201` uses the scoped data root and own session ID. `hook-env.test.ts:375–424,502–558` checks distinct children, shared paths, invalid IDs and symlinks. |
| 03b | Native commands, approval inputs and launch flags stay unchanged. | VERIFIED | Changes are in the hook bridge, its contracts and watcher. The native tools, command line and MCP approval implementation have no changes from `33de66223`. |
| 04a | Only current trusted routes receive edits. | VERIFIED | `file-events.ts:72–84,127–149`, `dispatch.ts:352–367` and pre-launch guards check trust, owner and target. Cases cover replacement by another hook on the same path, removal during preparation and shutdown. |
| 04b | New dynamic targets preserve literal matcher targets. | VERIFIED | `file-events.ts:86–125` combines static names with the latest usable list. The replacement scenario waits for a completion notice before editing old, new and anchor. |
| 05 | Newly shipped claims cite passing public scenarios. | VERIFIED | The 17 shipped rows and one new limited row cite seven distinct scenario titles in the focused adapter run. The generated ledger and feature checks passed in the parent's log. |

**16/17 truths verified.** One failed. All implemented transitions have test coverage in the recorded runs. The score excludes ConfigChange and conveys no finding about the availability of a native Windows runner or upstream 2.1.358 empty-list behavior.

### Required artifacts

All nine plan artifacts passed `verify.artifacts` across five plans. Source paths below omit `extensions/pi-claude-marketplace/`. The hook bridge lives in `bridges/hooks/`.

| Artifact | Status | Substantive use |
| --- | --- | --- |
| `domain/components/hook-events.ts` | VERIFIED | Admitted names, matcher rules and reason set feed partition and runtime matching. |
| `bridges/hooks/hook-payload.ts` | VERIFIED | Translator map and required fields supply serialized event data. |
| `platform/hook-watcher.ts` | VERIFIED | Observes parents and compares exact target metadata, with recovery and shutdown. |
| `test/platform/hook-watcher.test.ts` | VERIFIED | Thirteen cases include real files, deterministic timing and callback disposal. |
| `bridges/hooks/hook-env.ts` | VERIFIED | Both process paths strip inherited aliases and add a scoped file when eligible. |
| `bridges/hooks/hook-shell.ts` | VERIFIED | The resolved interpreter feeds the launch plan. Direct argv bypasses shell selection. |
| `bridges/hooks/file-events.ts` | VERIFIED | Holds selection, subscriptions, guards and dispatch for one session. |
| `features/hook/file-events.feature` | VERIFIED | Six scenarios use installed plugins and compare complete run tables. |
| `docs/hooks-compatibility.md` | VERIFIED | Lines 695–726 and 1792 describe the timing, path, error and import limits. |

### Key link verification

The literal-path query recognized two links and reported “Target not referenced in source” for seven. Inspection resolved the relative imports, callback and return-value paths for all nine.

| From | To | Status | Actual connection |
| --- | --- | --- | --- |
| partition.ts | hook-events.ts | WIRED | Lines 6–10, 95, 178 import and use MATCHER_RULES. |
| hook-payload.ts | payloads/file-changed.ts | WIRED | Lines 16, 69 register translateFileChanged for buildPayload. |
| hook-watcher.test.ts | hook-watcher.ts | WIRED | Tests replace targets, submit observations, tick timers and close. |
| dispatch-exec.ts | hook-env.ts | WIRED | Lines 82, 211–216 call prepareHookEnv after planSpawn. |
| async-rewake/registry.ts | hook-env.ts | WIRED | Lines 67, 341–346 use the same plan and add the dispatch marker. |
| event-router.ts | file-events.ts | WIRED | Lines 491, 767, 1907, 1947, 2060, 2075, 2147, 2259 and 2308 cover selection, refresh, compaction, close and startup. |
| file-events.ts | hook-watcher.ts | WIRED | Lines 4, 59, 66, 112, 209 create, replace and close the watcher. |
| wire-protocol.ts | dispatch.ts | WIRED | Validated watchPaths at lines 324–327 travel through HookExecResult. SessionStart collects outcomes at dispatch.ts:1718–1730. FileChanged collects them in file-events.ts:147–150. |
| parity/hook-events.json | features/hook/file-events.feature | WIRED | Lines 57–88 cite the exact edit, replacement and instruction scenarios. |

### Data-flow trace

| Input | Consumer | Result |
| --- | --- | --- |
| Pi systemPromptOptions.contextFiles | First-run snapshot and successful compaction | FLOWING — absolute paths, memory type and reason reach instruction stdin. |
| Directory notifications and lstat metadata | Revision comparison and current subscription | FLOWING — add, change or unlink with absolute path. |
| Validated synchronous outcomes | SessionStart and FileChanged update | FLOWING — usable paths replace the dynamic list, then current literal targets are merged. |
| Scope, own session ID and resolved shell | Synchronous and background spawn | FLOWING — the child environment gets the eligible file path. |
| Synchronous exit 2 stderr | fileNotices and showHookNotices | FLOWING — the user receives the notice. The scenario also checks the next model input. |
| Settings changes | ConfigChange | DISCONNECTED — there is no event producer or consumer. |

### Behavioral spot-checks

I inspected the parent's existing logs and the exact test bodies. I ran no duplicate tests, Cucumber jobs or project checks. The parent reserved that work. The phase records identify Node v24.15.0 for the focused evidence. The following results apply to the named behaviors only.

| Behavior | Recorded command or evidence | Result | Status |
| --- | --- | --- | --- |
| External changes, instructions and explicit PowerShell | `npm run test:cucumber:profile -- --profile adapter features/hook/file-events.feature features/hook/shells.feature:112 features/hook/async.feature:123` in `tmp/named3.log` | Seed 494301, 8/8 scenarios, 135/135 steps. Seven are new. The eighth exercises UserPromptSubmit. | PASS |
| Watcher disposal, launch ownership and shell matrices | `npm run check:commit` in `tmp/commit2.log` and `tmp/commit3.log` | Staged-pair checks passed for d8e89043 and d59a403c respectively. The watcher pair is unchanged between those commits. | PASS for the covered pairs |
| Full phase check | `npm run check` on Marbles at d015462e, Node v24.15.0 | Exit 0. Direct coverage passed. Adapter passed 5,494 and skipped five Windows cases. Builtin passed 401. | PASS |
| Native Windows fallback | Windows-only shell scenarios | Five Windows cases skipped on Linux. The injected platform in the spawn matrices covers selection only. | ? SKIP (not run) |

The first combined run at bb312a50 failed on absent prompt options. The guard at `event-router.ts:432–434` defaults the missing list to empty. An earlier focused HTTP failure in `tmp/guard-direct.log` concerned SubagentStop. The d59a403c staged check covered the updated HTTP pair. Neither the older runs nor the passing commit hooks establish a full phase pass.

### Probe execution

No plan or summary declares a shell probe. Discovery found no `scripts/**/tests/probe-*.sh` files. The investigation scripts in the research notes are outside the verification probe list.

### Requirements coverage

| Requirement | Plans | Outcome | Evidence |
| --- | --- | --- | --- |
| PENF-01 | 03, 04, 05 | SATISFIED for the approved hook scope | SC1, 03a. Native shell import stays a documented Pi gap. |
| PENF-02 | 03, 04, 05 | SATISFIED by D-CPL10-02 | SC2, 03b. Commands of hooks retain the variables. |
| PHEV-03 | 01, 04, 05 | SATISFIED with D-CPL10-03 timing | SC3, 01b–c. No prompt gives no startup report. |
| PHEV-04 | 01, 02, 04, 05 | SATISFIED for local updates | SC4a, 01a, 02a–c, 04a–b. Baseline parity for empty replies needs confirmation. |
| PHEV-05 | None assigned. Held in 01–04 | **ORPHANED, BLOCKED** | SC4b. Six open rows in hook-events, hook-input-other-events, hook-matchers and hook-running. |
| PHEV-10 | 03, 04, 05 | SATISFIED by D-CPL10-01 | SC5. Seven declined rows. |

### Decision coverage

Decision coverage verify (warning): could not parse decisions — possible format mismatch. Check the formatting of the CONTEXT.md decisions block (accepted forms: `- **D-NN:** text`, `- **D4-NN:** text` (phase-prefixed), `- **D-NN — title** body`).

The automated 0/0 count supplies no evidence. Manual comparison with PROJECT.md lines 3464–3466 found the Setup, native shell and instruction decisions in SC5, SC2 and SC3. The session-owned watcher preserves static targets. The pending settings decision has no recorded resolution.

### Test quality audit

| Test files | Requirements | Active evidence | Disabled | Circular | Strongest assertion |
| --- | --- | --- | --- | --- | --- |
| file-events.feature and shells.feature:112 | PENF-01, PHEV-03/04 | 7 new cases | 0 | 0 | Complete run rows, notices, model input and environment values |
| hook-watcher.test.ts | PHEV-04 | 13 cases | 0 | 0 | Writes, moves, recovery, disposal and ordered transitions |
| file-events.test.ts | PHEV-03/04 | 9 cases | 0 | 0 | Snapshot replay, retirement, trust, replacement and late answers |
| dispatch-exec and async-rewake/registry tests | PENF-01/02 | 8 launch cases per lane plus retirement checks | 0 | 0 | Effective spawn options and unchanged inherited values |
| hook-env, dispatch, router, translator, matcher and wire tests | PENF-01, PHEV-03/04 | Active paired cases | 0 | 0 | Value and behavioral assertions for paths, malformed results and routing |

No disabled proof or circular expected-output generation was found. Fixture writes provide inputs. No weak assertion was the sole proof of a scored behavior. The recorder sorts rows, so the public scenario alone cannot prove dispatch order. The instruction unit case checks the ordered calls. The existing asyncRewake scenario at `async.feature:123` exercises UserPromptSubmit and supplies no event-specific proof of FileChanged wake behavior.

### Anti-patterns found

| File | Location | Severity | Finding |
| --- | --- | --- | --- |
| domain/components/hook-events.ts | Admitted event list | BLOCKER | ConfigChange has a known name but no dispatch path. |
| docs/hooks-compatibility.md | 712 | WARNING | The explicit empty-list result is documented for 2.1.332 only. The current ledger baseline is 2.1.358. |

No unresolved debt marker, placeholder implementation or hardcoded output was found in the changed implementation, test and documentation files. The initially empty watch list receives live outcomes. No plan contains a deferred human-check block or separate prohibition.

### Human verification required

1. **Decide ConfigChange scope and veto behavior.** Identify the eligible settings and resource paths and any reload action a block may affect. Explicit Pi reload and autoapply remain unchanged pending the decision.
2. **Confirm empty FileChanged watchPaths on 2.1.358.** Seed a dynamic path, return an explicit empty list, then edit that path and an independent matcher target. Pi retains both because `file-events.ts:115–124` replaces only a nonempty valid list. The unit case at `file-events.test.ts:183` calls update directly. It cannot establish the upstream behavior. Record whether the baseline retains the dynamic path. Do not infer clearing from CwdChanged.
3. **Check native Windows behavior.** Exercise the PowerShell fallback without Git Bash. Confirm that neither event receives CLAUDE_ENV_FILE even when the parent supplied a differently cased spelling. Linux stand-ins cannot exercise native Windows process creation.

### Gaps summary

The one implementation blocker is PHEV-05. The hold in the plans preserves the maintainer's decision authority and leaves the roadmap goal incomplete. No later phase has a specific commitment to close it. The phase must remain open.

_Verified by gsd-verifier at 2027-01-01T23:00:04Z._
