---
phase: 10-skill-frontmatter-hooks
verified: 2026-12-21T15:23:40Z
status: passed
score: 16/16 must-haves verified
covered_files: [".planning/phases/10-skill-frontmatter-hooks/10-01-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-01-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-02-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-02-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-03-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-03-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-04-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-04-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-05-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-05-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-06-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-06-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-07-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-07-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-08-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-08-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-09-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-09-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-10-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-10-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-11-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-11-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-12-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-12-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-13-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-13-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-14-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-14-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-15-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-15-SUMMARY.md","docs/env-vars.md","docs/hooks-compatibility.md","docs/research/claude-skill-hooks.md","docs/research/parity-gaps/skills-commands.md","docs/skills-commands-compatibility.md","extensions/pi-claude-marketplace/bridges/commands/staged-command.ts","extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts","extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts","extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts","extensions/pi-claude-marketplace/bridges/skills/index.ts","extensions/pi-claude-marketplace/bridges/skills/skill-names.ts","extensions/pi-claude-marketplace/bridges/skills/stage.ts","extensions/pi-claude-marketplace/bridges/skills/types.ts","extensions/pi-claude-marketplace/domain/components/hooks.ts","extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts","extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/skill-discovery.ts","extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts","extensions/pi-claude-marketplace/domain/skill-hooks.ts","extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts","extensions/pi-claude-marketplace/edge/handlers/marketplace/remove.ts","extensions/pi-claude-marketplace/edge/register.ts","extensions/pi-claude-marketplace/edge/skill-aliases.ts","extensions/pi-claude-marketplace/edge/skill-hooks.ts","extensions/pi-claude-marketplace/edge/skill-read.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts","extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts","extensions/pi-claude-marketplace/orchestrators/plugin/info.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts","extensions/pi-claude-marketplace/orchestrators/skill-hooks-entry.ts","extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts","extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts","extensions/pi-claude-marketplace/shared/errors-bridges.ts","features/hook/idle-notification.feature","features/hook/lifecycle.feature","features/lib/hook-files.ts","features/skill/frontmatter.feature","features/skill/hooks.feature","features/skill/run-effort.feature","features/step_definitions/skill/frontmatter-hooks.steps.ts","test/architecture/config-state-consistency.test.ts","test/architecture/cross-op-convergence.test.ts","test/architecture/declared-component-path-overlap.test.ts","test/architecture/hooks-async-rewake.test.ts","test/architecture/hooks-if-field.test.ts","test/bridges/hooks/async-rewake/registry.test.ts","test/bridges/hooks/dispatch-exec.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/event-adapters.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/exec-result.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-env.test.ts","test/bridges/hooks/idle-notification.test.ts","test/bridges/hooks/model-switch.test.ts","test/bridges/hooks/observed-subagent.test.ts","test/bridges/hooks/on-failure.test.ts","test/bridges/hooks/routing-state.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/skill-hook-overlay.test.ts","test/bridges/hooks/spawn-helpers.test.ts","test/bridges/hooks/subagent-lifecycle.test.ts","test/bridges/hooks/subagent-start.test.ts","test/bridges/skills/index.test.ts","test/bridges/skills/skill-names.test.ts","test/bridges/skills/stage.test.ts","test/domain/components/hooks/claude-hook-events.test.ts","test/domain/invocation-frontmatter.test.ts","test/domain/plugin-resolver.test.ts","test/domain/skill-discovery.test.ts","test/domain/skill-hooks-resolution.test.ts","test/domain/skill-hooks.test.ts","test/domain/skill-source-frontmatter.test.ts","test/edge/handlers/marketplace/remove.test.ts","test/edge/skill-aliases.test.ts","test/edge/skill-hooks.test.ts","test/edge/skill-read.test.ts","test/index.test.ts","test/integration/marketplace-layer-remove.test.ts","test/orchestrators/import/execute.test.ts","test/orchestrators/marketplace/remove.test.ts","test/orchestrators/plugin/info.test.ts","test/orchestrators/skill-hooks-entry.test.ts","test/orchestrators/skill-hooks.test.ts","test/orchestrators/skill-invocation.test.ts","test/shared/errors-bridges.test.ts"]
covered_digest: "v4:sha256:3eb58afe215f53474dc1b19da1b27fecd43b724e6f34e3da3bd7f6c0830b6c1a"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
---

# Phase 10 skill frontmatter hooks

## Goal achievement

All four roadmap criteria are met. The table groups overlapping plan truths by the behavior they require. Paths under `bridges`, `domain`, `edge` and `orchestrators` are relative to `extensions/pi-claude-marketplace`.

| # | Observable truth | Status | Evidence |
|---|---|---|---|
| 1 | The decision precedes the plan | VERIFIED | D-RG10-01 through D-RG10-05 already appear in the context at the parent of 7de59442. PROJECT.md records the amendments and pending maintainer review. |
| 2 | Plugin routing retains its behavior | VERIFIED | Plan 01. The plugin origin factory in event-router.ts supplies the required routing-state.ts field. The dispatch suite checks plugin behavior and merged declarations. Three of the planned 60 test projections were not routing entries. |
| 3 | A staged skill retains raw hooks | VERIFIED | Plan 02. stage.ts captures the source value and writes the optional member through writeSkillRecord in skill-names.ts. Paired tests cover missing, nested, malformed and non-serializable values and record compatibility. State schema remains unchanged. |
| 4 | Only runnable events route, after plugin hooks | VERIFIED | Plan 03. domain/skill-hooks.ts filters names against the event table before parseHooksConfigValue. event-router.ts rebuilds plugin entries before skill shares. Overlay tests cover trust, replacement, independent runtimes and unchanged generation. The idle-notification feature checks the excluded Notification case. |
| 5 | Discovery preserves staging choices | VERIFIED | Plan 04. Staging and resolution import domain/skill-discovery.ts and share the skill frontmatter parser. Paired tests and the frontmatter feature cover duplicate names and shadowing. |
| 6 | Typed starts obey trust and ownership | VERIFIED | Plan 05. edge/skill-aliases.ts awaits the starter on the inline path. startInScope in orchestrators/skill-hooks.ts validates trust, state ownership and enabled status. storeSkillHooks compares the drop count before registration. Starter tests cover overlapping reads and failures. |
| 7 | The invoking line does not run its new prompt hooks | VERIFIED | Plan 06. The first four scenarios in features/skill/hooks.feature exercise actual recording handlers through tool calls and later prompts, including ordering and persistence. |
| 8 | A permitted model read starts hooks for the next message | VERIFIED | Plan 07. index.ts supplies the same starter to aliases and defaultSkillReadPorts. edge/skill-read.ts starts after the run settings. The feature covers forks and disabled model invocation. test/index.test.ts exercises the child guard through the registered handler. |
| 9 | The skill environment excludes plugin data | VERIFIED | Plan 08. hook-env.ts handles the skill origin, spawn-helpers.ts refuses data references and dispatch.ts keeps the later origin. Scenarios check the environment, refusal and merged command. |
| 10 | Only successful skill runs consume once slots | VERIFIED | Plan 09. dispatch-exec.ts sets success, dispatch.ts spends the matching copies and skill-hook-overlay.ts checks start identity and slot before filtering the bucket and emitting a change. Tests cover errors, blocking, timeout, background launch, duplicates and overlapping starts. Scenarios check first success and rearming. |
| 11 | Limits apply to the plugin in this session | VERIFIED | Plan 10. skillHookCounts feeds exceededLimit before the runtime inserts a share. Overlay tests check exactly 1,024 handlers and 16,384 matcher characters, one over each, and replacement. The matcher scenario confirms the whole start is refused. |
| 12 | Reload preserves starts and spends while rejected starts stay ended | VERIFIED | Plan 11. registerSkillHookSession delegates to createSkillHookSession. The entry fold uses getEntries in append order, filters by boundary, checks staged containment, ownership and digest, and restores spent slots. The session tests cover branch changes, invalid input, disabled owners, failed reads and changed records. |
| 13 | Session and plugin changes have distinct lifetimes | VERIFIED | Plan 12. The hooks feature checks reload, compaction, resume, fork, new session, disable, uninstall and update. Runtime change listeners persist removals. Marketplace removal and reconcile drop the affected plugin shares. |
| 14 | Only eligible dropped hooks require partial consent | VERIFIED | Plan 13. plugin-resolver.ts calls resolveSkillHooks after plugin hooks. The resolver skips forked skills, merges dropped events and preserves mismatch information. The mixed-plugin test and install, update and info scenarios exercise these results. |
| 15 | Install distinguishes skills from commands | VERIFIED | Plan 14. stage.ts and staged-command.ts select the kind for invocationFieldWarnings. skillHookWarnings uses the event classifier and parser. The paired tests cover ordering, name limits, escaped controls and repeated reads. frontmatter.feature checks the actual install notes. |
| 16 | Compatibility pages describe the measured boundary and point to executable examples | VERIFIED | Plan 15. Both compatibility pages link to the scenarios. hooks-compatibility.md links the upstream evidence. The scope and remaining limits appear in the research and compatibility pages. All 368 scenario references target scenario lines, including all 30 hook scenarios on each page. |

## Required artifacts and key links

I checked the 47 artifact declarations and 35 links in the 15 plans against the resulting tree. All files exist. The GSD pattern checks missed two superseded spellings. The plugin flatten now gets its origin through `originOf: () => PLUGIN_HOOK_ORIGIN`. The former standalone starter is now `createSkillHookSession(...).starter`. The generic link checker also missed TypeScript imports, callbacks and scenario references. The paths in the table trace these links directly.

## Data flow

| Input | Consumer | Result | Status |
|---|---|---|---|
| Skill source frontmatter | stage.ts and skill-names.ts | Staged record read by the typed and model paths | FLOWING |
| Installed owner, trust, staged hooks | startInScope and storeSkillHooks | Per-runtime shares and live routing buckets | FLOWING |
| Execution result and start identity | spendOnceHooks and change listener | Removed slot and persisted spent entry | FLOWING |
| Session entries and staged digest | liveSkillStarts and replay | Current authorized shares only | FLOWING |
| Discovered inline skill hooks | resolveSkillHooks and plugin/info.ts | Partial consent and dropped-hook details | FLOWING |
| Skill or command frontmatter | invocationFieldWarnings | Kind-specific install lines | FLOWING |

### Decision Coverage

Decision coverage verify (warning): could not parse decisions — possible format mismatch. Check the formatting of the CONTEXT.md decisions block (accepted forms: `- **D-NN:** text`, `- **D4-NN:** text` (phase-prefixed), `- **D-NN — title** body`).

The automated result of zero parsed decisions is inconclusive. Manual checks map D-RG10-01 to rows 6–8, D-RG10-02 to rows 3 and 12–13, D-RG10-03 to rows 2, 4 and 9–11, D-RG10-04 to rows 4 and 15, and D-RG10-05 to rows 5, 14 and 15. The context and refreshed research describe the same start paths and limits.

## Requirements

| ID | Plans | Verdict |
|---|---|---|
| FMRUN-06 | 01–03, 05–13, 15 | SATISFIED on the extension-owned paths. Rows 1–14 and 16 establish the decision, lifetime, once semantics, limits and consent. |
| FMRUN-08 | 04, 07, 13–15 | SATISFIED for the skill-hook portion only. Phase 17 owns the milestone-wide warning audit and remaining Pi limitations. Keep the requirement open. |

No other requirement maps to Phase 10 or appears in its plan frontmatter.

## Behavioral spot-checks

I used Node v26.15.1 with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-isolation=none --test-name-pattern '<pattern>' <file>`. All named checks passed. The earlier combined npm run check exited 0 at 9e1af396 with 3,171 scenarios and 462 direct coverage records. The final combined `npm run check` exited 0 at `f77b9ad1` on Node v26.15.1. All 2,914 adapter and 257 builtin scenarios passed. Direct coverage produced 462 records.

| Test file under test/ | Pattern | Result |
|---|---|---|
| index.test.ts | a staged skill read starts no hooks | PASS |
| orchestrators/skill-hooks.test.ts | resume closes a start on another branch | PASS |
| bridges/hooks/skill-hook-overlay.test.ts | a run of an earlier start leaves a later start | PASS |
| bridges/hooks/skill-hook-overlay.test.ts | only other skills of the same plugin count | PASS |
| bridges/hooks/dispatch.test.ts | runs a skill's once hook for the first event only | PASS |
| domain/skill-hooks-resolution.test.ts | only the inline skill contributes | PASS |
| integration/concurrent-install.test.ts | different-plugin same-scope race | PASS |

Plan 14's concurrency backstop also passed a direct check with 100 distinct skill and event names using Promise.all. Each invocationFieldWarnings result had its own array and the expected pair of names. The separate same-scope race checks the lock.

| orchestrators/skill-hooks.test.ts | a skill with malformed hooks | PASS for both cases at f77b9ad1 |

## Probe execution and test quality

No project probe shell script was declared. I invoked the production session and routing factories with an in-memory entry sink. A valid PreToolUse declaration followed by a malformed string initially wrote two starts while the runtime held zero shares. After the correction, the same probe wrote a start and a removal and retained zero shares.

The 24 test-tier prohibitions have evidence in the paired tests, architecture checks, feature assertions or documentation checks described above. I found no skipped requirement tests, unreferenced debt markers, stub output or missing human-check blocks. The recording scenarios exercise observable commands and wait for subsequent events when asserting absence. The focused probes cover behavior that the feature harness does not expose.

## Remaining risk

WR-01 remains a performance warning. The original 2,000-skill list benchmark measured a 3.55× increase. Plan 13 asks for a review record at that threshold. The warning and further measurements are in 10-REVIEW.md. There is no speed acceptance criterion for this phase.

## Human verification required

None for Phase 10. The earlier Phase 6 checks are separate.

## Gaps summary

No outstanding Phase 10 gap. The corrected fork-consent scenario citations, branch replay and invalid-start recording are included in this verification.
