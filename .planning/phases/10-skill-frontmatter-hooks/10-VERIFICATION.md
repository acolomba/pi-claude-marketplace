---
phase: 10-skill-frontmatter-hooks
verified: 2026-12-24T11:40:47Z
status: passed
score: 16/16 must-haves verified
covered_files: [".planning/phases/10-skill-frontmatter-hooks/10-01-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-01-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-02-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-02-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-03-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-03-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-04-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-04-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-05-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-05-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-06-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-06-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-07-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-07-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-08-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-08-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-09-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-09-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-10-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-10-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-11-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-11-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-12-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-12-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-13-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-13-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-14-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-14-SUMMARY.md",".planning/phases/10-skill-frontmatter-hooks/10-15-PLAN.md",".planning/phases/10-skill-frontmatter-hooks/10-15-SUMMARY.md","docs/env-vars.md","docs/hooks-compatibility.md","docs/research/claude-skill-hooks.md","docs/research/parity-gaps/skills-commands.md","docs/skills-commands-compatibility.md","extensions/pi-claude-marketplace/bridges/commands/staged-command.ts","extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts","extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts","extensions/pi-claude-marketplace/bridges/skills/index.ts","extensions/pi-claude-marketplace/bridges/skills/skill-names.ts","extensions/pi-claude-marketplace/bridges/skills/stage.ts","extensions/pi-claude-marketplace/bridges/skills/types.ts","extensions/pi-claude-marketplace/domain/components/hooks.ts","extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts","extensions/pi-claude-marketplace/domain/components/hooks/partition.ts","extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts","extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/skill-discovery.ts","extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts","extensions/pi-claude-marketplace/domain/skill-hooks.ts","extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts","extensions/pi-claude-marketplace/domain/skill-tokens.ts","extensions/pi-claude-marketplace/edge/handlers/marketplace/remove.ts","extensions/pi-claude-marketplace/edge/register.ts","extensions/pi-claude-marketplace/edge/skill-aliases.ts","extensions/pi-claude-marketplace/edge/skill-hooks.ts","extensions/pi-claude-marketplace/edge/skill-read.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts","extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts","extensions/pi-claude-marketplace/orchestrators/plugin/info.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts","extensions/pi-claude-marketplace/orchestrators/skill-hooks-entry.ts","extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts","extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts","extensions/pi-claude-marketplace/shared/errors-bridges.ts","extensions/pi-claude-marketplace/shared/frontmatter-repair.ts","features/hook/agent-install.feature","features/hook/handler-types.feature","features/hook/idle-notification.feature","features/hook/lifecycle.feature","features/hook/mcp-tool-hooks.feature","features/lib/hook-files.ts","features/skill/frontmatter.feature","features/skill/hooks.feature","features/skill/run-effort.feature","features/step_definitions/skill/frontmatter-hooks.steps.ts","test/architecture/config-state-consistency.test.ts","test/architecture/cross-op-convergence.test.ts","test/architecture/declared-component-path-overlap.test.ts","test/architecture/hooks-async-rewake.test.ts","test/architecture/hooks-if-field.test.ts","test/bridges/hooks/async-rewake/registry.test.ts","test/bridges/hooks/dispatch-agent.test.ts","test/bridges/hooks/dispatch-exec.test.ts","test/bridges/hooks/dispatch-prompt.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/ended-result.test.ts","test/bridges/hooks/event-adapters.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/exec-result.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-env.test.ts","test/bridges/hooks/http-exec.test.ts","test/bridges/hooks/idle-notification.test.ts","test/bridges/hooks/mcp-tool-exec.test.ts","test/bridges/hooks/model-switch.test.ts","test/bridges/hooks/observed-subagent.test.ts","test/bridges/hooks/on-failure.test.ts","test/bridges/hooks/routing-state.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/skill-hook-overlay.test.ts","test/bridges/hooks/spawn-helpers.test.ts","test/bridges/hooks/subagent-lifecycle.test.ts","test/bridges/hooks/subagent-start.test.ts","test/bridges/skills/index.test.ts","test/bridges/skills/skill-names.test.ts","test/bridges/skills/stage.test.ts","test/domain/components/hooks/claude-hook-events.test.ts","test/domain/components/hooks/pi-subagents-need.test.ts","test/domain/invocation-frontmatter.test.ts","test/domain/plugin-resolver.test.ts","test/domain/skill-discovery.test.ts","test/domain/skill-hooks-resolution.test.ts","test/domain/skill-hooks.test.ts","test/domain/skill-source-frontmatter.test.ts","test/domain/skill-tokens.test.ts","test/edge/handlers/marketplace/remove.test.ts","test/edge/skill-aliases.test.ts","test/edge/skill-hooks.test.ts","test/edge/skill-read.test.ts","test/index.test.ts","test/integration/marketplace-layer-remove.test.ts","test/orchestrators/import/execute.test.ts","test/orchestrators/marketplace/remove.test.ts","test/orchestrators/plugin/info.test.ts","test/orchestrators/skill-hooks-entry.test.ts","test/orchestrators/skill-hooks.test.ts","test/orchestrators/skill-invocation.test.ts","test/shared/errors-bridges.test.ts","test/shared/frontmatter-repair.test.ts"]
covered_digest: "v4:sha256:cf3c80eb41054f4922f9e2b5bdd970c9eb6acb6a9e65566fa73c9b77124c9497"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
re_verification:
  previous_status: passed
  previous_score: 16/16
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 10 skill frontmatter hooks

## Third refresh

Source state `cc5382c3`. One fix changed source after `0a9bfbaf`: `3dea803b` (D-RG17-12). Truths 14 and 16 were traced again on the difference. The other truths are carried over.

- A skill's `PostModelSwitch` matcher that matches no Claude Code model name now gives `{hook matcher mismatch}`. A skill's tool hook on only `Agent` or `Task` now gives `{requires pi-subagents}`. Neither one requires `--partial`.
- A skill that forks, is shadowed or has a `hooks` map that the parser refuses returns before both reports (`domain/skill-hooks-resolution.ts`). Unit rows in `skill-hooks-resolution.test.ts` cover the three cases.
- The plugin's own mismatches are kept: `resolveHooks` runs first (`domain/plugin-resolver.ts`), and the skill step appends to its list. Its `agentHook` flag is merged, not replaced.
- D-RG17-12 matches the code, including one shared pattern run for all skills beside the run of the plugin's own hooks.
- Run: no test. The logs of the full check at `cc5382c3` show exit 0 for integration, static checks, unpaired tests, direct coverage and cucumber (3,464 adapter and 271 builtin scenarios). All 391 citations on the two compatibility pages name a `Scenario` line.

## Second refresh

Source state `0a9bfbaf`. Two fixes changed source after `bed8b0a9`: `f4480939` (D-RG17-10) and `6303b5e1` (D-RG17-09 as amended). Truths 3, 5, 14, 15 and 16 were traced again on the difference. The other truths are carried over from the first refresh.

- D-RG17-10: install now rewrites references only in the body, `description`, `when_to_use` and `argument-hint`. The `hooks:` copy in the staged `SKILL.md` keeps the author's names. `stage.test.ts` has a row that pins the staged field and the record together.
- D-RG17-09 as amended: the staged file must hold the author's tool limits and `agent`, and a lone CR counts as a line end. `rawHooks` still comes from the source parse and the record is still written last. Discovery, resolution and staging share that parser.
- Truth 16: all 388 citations on the two compatibility pages name a `Scenario` line, and the skills page now cites `features/skill/hooks.feature:807`.
- Run: the staging probe again, which showed the author's names in the record and in the staged `hooks:` key. No test was run again. The log of the full check at `ed2064a1` shows exit 0 for integration, static checks, unpaired tests, direct coverage and cucumber (3,460 adapter and 271 builtin scenarios), and no source changed after that commit.

## First refresh

Source state `bed8b0a9`. The last source change is in `222c0896`. The previous report was written at `6eb4717d` (passed, 16/16). Since then, 60 of its covered files changed.

**What changed that can touch this phase:**

- Later phases added the `http`, `prompt`, `agent` and `mcp_tool` handler types to skill hooks. The `once` mark moved from `dispatch-exec.ts` to `bridges/hooks/ended-result.ts`, and `dispatch.ts` gained a model-check queue that also covers skill shares.
- D-RG17-07 lets a skill's `once` prompt hook spend.
- D-RG17-09 widened the frontmatter repair, and `fillSkillSource` now checks the keys inside `hooks` after it fills values.
- D-SI-01 (ISO-04) makes a project whose store is shared with the user scope load no project skill hooks.
- `reset` also drops a removed plugin's skill hooks (`orchestrators/reset/reset.ts`).

**Traced again:** truths 3 to 16, the four handler types through the `once` spend, the raw-record path through staging, and the drop callers of disable, uninstall, update, marketplace remove and reset.

**Run, all with exit 0:**

- 26 named unit test files for the skill-hook modules: 2,088 of 2,088 passed.
- `features/skill/hooks.feature`, `adapter` profile: 33 of 33 scenarios passed.
- Six named `adapter` scenarios from `agent-install.feature`, `mcp-tool-hooks.feature`, `handler-types.feature` and `frontmatter.feature`: all passed.
- A staging probe in `/var/tmp/rg/reverify/10/probe.mjs`, described below.

The full suites were not run again. The logs of the gate run at `222c0896` show exit 0 for integration, static checks, unpaired tests, direct coverage and the second cucumber run. The first cucumber run had exit 1.

## Goal achievement

All roadmap criteria still hold. Paths under `bridges`, `domain`, `edge`, `orchestrators` and `shared` are relative to `extensions/pi-claude-marketplace`.

| # | Observable truth | Status | Evidence on current code |
|---|---|---|---|
| 1 | The decision precedes the plan | VERIFIED | D-RG10-01 to D-RG10-05 are in `10-CONTEXT.md` and `PROJECT.md`. PROJECT.md records them as pending the maintainer's review. |
| 2 | Plugin routing retains its behavior | VERIFIED | `rebuildRoutingTablesWith` still flattens every plugin first with `PLUGIN_HOOK_SOURCE`. `dispatch.test.ts` passed. |
| 3 | A staged skill retains raw hooks | VERIFIED | `bridges/skills/stage.ts` takes `rawHooks` from the source parse, before the reference rewrite and the variable fill, and writes it through `writeSkillRecord` last. `stage.test.ts` and the probe confirm it. Changed by D-RG17-09: a source that YAML refused can now be repaired and give hooks, and a filled value that would change a key inside `hooks` refuses the install. |
| 4 | Only runnable events route, after plugin hooks | VERIFIED | `readSkillHooks` in `domain/skill-hooks.ts` is unchanged. The overlay flatten follows the plugins. The runnable handler types are now five (`bridges/hooks/handler-router.ts`), as D-RG10-03 provides for new types (D-RG11-01, D-RG12-01, D-RG13-01, D-RG14-01). |
| 5 | Discovery preserves staging choices | VERIFIED | Staging and `domain/skill-hooks-resolution.ts` still use `discoverPluginSkills` and `parseSkillSourceFrontmatter`, so both see the same repaired source. Paired tests passed. |
| 6 | Typed starts obey trust and ownership | VERIFIED | `edge/skill-aliases.ts` still awaits `startHooks.start` only on the path that does not fork. `startInScope` checks trust, ownership and enabled state. Added by D-SI-01: a project of a shared store starts none (`skippedProject`), pinned by the ISO-04 case in `test/orchestrators/skill-hooks.test.ts`. |
| 7 | The invoking line does not run its new prompt hooks | VERIFIED | Scenario at `features/skill/hooks.feature:28` passed. |
| 8 | A permitted model read starts hooks for the next message | VERIFIED | `edge/skill-read.ts` starts after the run settings. `stagedSkillStart` refuses a skill the model may not start. Scenarios at lines 114, 136 and 159 passed. |
| 9 | The skill environment excludes plugin data | VERIFIED | `hook-env.ts` and `spawn-helpers.ts` still handle the skill origin. Scenarios at lines 201, 226 and 251 passed. |
| 10 | Only successful skill runs consume once slots | VERIFIED | `runHooks` in `dispatch.ts` calls `spendOnceHooks` on `succeeded`. Command, HTTP and MCP tool hooks set it through `ended-result.ts`, a background command at its start, prompt and agent hooks on `ok: true`. Changed by D-RG17-07: a prompt hook also spends on `impossible: true` at `Stop` or `SubagentStop`. An agent hook does not, as D-RG13-03 ignores `impossible`. Scenarios for command, HTTP, prompt, agent and MCP tool hooks passed. |
| 11 | Limits apply to the plugin in this session | VERIFIED | `skillHookCounts` and `exceededLimit` are unchanged and count handlers of every type. Overlay tests and the scenario at line 378 passed. |
| 12 | Reload preserves starts and spends while rejected starts stay ended | VERIFIED | `createSkillHookSession` differs only by the shared-store check. Session and entry tests and the scenarios at lines 403 to 539 passed. |
| 13 | Session and plugin changes have distinct lifetimes | VERIFIED | Every drop goes through `removePluginConfigFromCache`, which calls `dropPluginSkillHooks`. Its callers include disable, uninstall, update, marketplace remove and reset. Scenarios at lines 566, 612 and 658 and `marketplace/remove.test.ts` passed. |
| 14 | Only eligible dropped hooks require partial consent | VERIFIED | `domain/plugin-resolver.ts` still calls `resolveSkillHooks`. The resolver now also records agent, MCP tool and HTTP host facts. Added by D-RG17-12: a skill's matcher mismatch and `Agent`-only tool hook are reported without partial consent. Scenarios at lines 703 to 790, 918, 936 and 969 and `handler-types.feature` passed. |
| 15 | Install distinguishes skills from commands | VERIFIED | `domain/invocation-frontmatter.ts` drops `paths` for a skill and `hooks` and `paths` for a command (D-RG17-02). Its unit test and the two skill-hook note scenarios in `frontmatter.feature` passed. |
| 16 | Compatibility pages describe the measured boundary and point to executable examples | VERIFIED | The Skill hooks section of `hooks-compatibility.md` states the new types and D-RG17-07. All 391 `feature:line` citations on the two compatibility pages name a `Scenario` line. |

**Score:** 16/16 truths verified, 0 behavior-unverified.

## Names that install rewrites inside `hooks`

The first refresh found that install rewrote references in the unused `hooks:` copy of the staged `SKILL.md`, and that no test pinned the record against that rewrite. Both points are closed. `rewriteSourceReferences` (`domain/skill-tokens.ts`) leaves `hooks` as the author wrote it, and `stage.test.ts` ("keeps the names in a skill's hooks as the author wrote them") pins both forms. The probe in `/var/tmp/rg/reverify/10/probe.mjs` agrees for all five handler types. The variables and options in the staged copy are still filled, so a value that would change a key inside `hooks` still refuses the install (D-RG17-09).

## Required artifacts and key links

`verify.artifacts` and `verify.key-links` ran on all 15 plans. Two artifact patterns miss, both superseded spellings that the previous report already named: the plugin origin is `originOf: () => PLUGIN_HOOK_ORIGIN`, and the starter is `createSkillHookSession(...).starter`. The generic link checker does not follow TypeScript imports. A manual import check left one unmatched pair, `orchestrators/skill-hooks.ts` to `event-router.ts`, which is wired through `bridges/hooks/index.ts`.

## Data flow

| Input | Consumer | Result | Status |
|---|---|---|---|
| Skill source frontmatter | stage.ts and skill-names.ts | Staged record read by the typed and model paths | FLOWING |
| Installed owner, trust, staged hooks | startInScope and storeSkillHooks | Per-runtime shares and live routing buckets | FLOWING |
| Routed skill entry | handler-router.ts | One executor for each of the five handler types | FLOWING |
| Execution result and start identity | spendOnceHooks and change listener | Removed slot and persisted spent entry | FLOWING |
| Session entries and staged digest | liveSkillStarts and replay | Current authorized shares only | FLOWING |
| Discovered inline skill hooks | resolveSkillHooks and plugin/info.ts | Partial consent and dropped-hook details | FLOWING |
| Skill or command frontmatter | invocationFieldWarnings | Kind-specific install lines | FLOWING |

## Requirements

| ID | Plans | Verdict |
|---|---|---|
| FMRUN-06 | 01–03, 05–13, 15 | SATISFIED. The closing-state row in REQUIREMENTS.md (state 1, D-RG10-01 to D-RG10-05 and D-RG17-07) is supported: its three scenarios exist and passed. |
| FMRUN-08 | 04, 07, 13–15 | SATISFIED for the skill-hook portion. The closing-state row belongs to Phase 17 and was not judged here. |

The D-RG10, D-RG17-07, D-RG17-09, D-RG17-10 and D-RG17-12 decisions were settled autonomously and await the maintainer's review. This report does not approve them.

## Anti-patterns and remaining risk

- Info: in the Handler types section of `hooks-compatibility.md`, the last sentence about `info` says that the `hooks:` line also lists the event of a mismatched hook. The paragraph now covers skills too, but `hookSummaryEntriesOf` (`orchestrators/plugin/info.ts`) lists no skill hook that is only type-mismatched. This is from reading the code.
- No debt marker was found in the skill-hook source files that were scanned.
- WR-01, the list cost of reading skill files (3.55× in 10-13-SUMMARY.md), was not measured again. There is no speed criterion.
- A tool call in the same model message as the skill read is not covered. This is the recorded Pi limit of D-RG10-01.

## Human verification required

None.

## Gaps summary

No Phase 10 gap.
