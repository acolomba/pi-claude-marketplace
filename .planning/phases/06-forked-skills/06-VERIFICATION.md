---
phase: 06-forked-skills
verified: 2026-12-24T07:21:33Z
status: gaps_found
score: 6/8 must-haves verified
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
  - "extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/skill-tokens.ts"
  - "extensions/pi-claude-marketplace/domain/tool-list.ts"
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
  - "extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts"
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
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts"
  - "extensions/pi-claude-marketplace/persistence/state-io.ts"
  - "extensions/pi-claude-marketplace/platform/pi-api.ts"
  - "extensions/pi-claude-marketplace/platform/subagent-bus.ts"
  - "extensions/pi-claude-marketplace/platform/subagent-child.ts"
  - "extensions/pi-claude-marketplace/shared/frontmatter-repair.ts"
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
  - "test/domain/fork-agent.test.ts"
  - "test/edge/fork-wait-ui.test.ts"
  - "test/fork-child.test.ts"
  - "test/orchestrators/fork/hook-guard.test.ts"
  - "test/orchestrators/fork/plugin-agent.test.ts"
  - "test/orchestrators/fork/run-fork.test.ts"
covered_digest: "v4:sha256:a6ddc80bcdab67127fdf84df13193cdc24311a3c5c6f3e49c19689c519cc4a26"
behavior_unverified: 0
overrides_applied: 1
overrides:
  - must_have: "SC3 (HTYP-08), waiting lane: the same marker and notice"
    reason: "The maintainer accepts that the child of a waiting fork carries no marker and shows no notice. That child loads only fork-child.ts and has no start point for a fork, so the chain already ends at one level (D-RG6-06)."
    accepted_by: "acolomba"
    accepted_at: "2026-12-22T16:00:00Z"
re_verification:
  previous_status: passed
  previous_score: 8/8
  gaps_closed: []
  gaps_remaining: []
  regressions: []
gaps:
  - truth: "SC1 (FMRUN-04): a context: fork skill or command runs its body as the task of a child of the agent type that agent names"
    status: failed
    reason: "Install rewrites the agent value of a skill or command when the same plugin has a skill or command with the agent's name. agent: demo:reviewer is staged as /demo:reviewer (command namesake) or /skill:demo-reviewer (skill namesake). No agent has that name, so the fork runs as general-purpose, with one debug line and no notice."
    artifacts:
      - path: "extensions/pi-claude-marketplace/domain/skill-tokens.ts"
        issue: "rewriteMarkdownReferences rewrites every frontmatter line except the disallowed-tools node, so it also rewrites the agent value, which names an agent and not a skill or command"
      - path: "extensions/pi-claude-marketplace/bridges/skills/stage.ts"
        issue: "stageSkill applies that rewrite to the whole source, frontmatter included"
      - path: "extensions/pi-claude-marketplace/bridges/commands/staged-command.ts"
        issue: "buildStagedCommand applies that rewrite to the whole filled source, frontmatter included"
    missing:
      - "Keep the agent node of a skill's and a command's frontmatter as the author wrote it, as disallowed-tools is kept"
      - "A scenario or unit case with an agent and a skill or command of the same name, which fails without the change"
      - "Plugins that are already installed keep the rewritten value until reinstall or an update to a new version; say so or heal it"
  - truth: "The fork's limits hold, and a fork never runs unlimited or under another agent"
    status: partial
    reason: "Same cause. The skill's own limits hold, but the fork runs under another agent, so the tools list of the named agent is lost. A read-only agent's fork gets bash."
    artifacts:
      - path: "extensions/pi-claude-marketplace/domain/skill-tokens.ts"
        issue: "See the first gap"
    missing:
      - "Closed by the fix of the first gap"
deferred:
  - truth: "The hook half of HTYP-08: a child that a hook starts cannot start children without limit"
    addressed_in: "Phase 13"
    evidence: "Phase 6 notes in ROADMAP.md: 'Phase 13 applies the same marker to a child that a hook starts.' Phase 13 is complete."
---

# Phase 6: Forked Skills Verification Report

**Phase Goal:** With pi-subagents loaded, a skill with `context: fork` runs its body in a child of the agent type that it names, in the background by default, or in the same run with `background: false`. A child that a skill starts cannot start further children without limit.
**Verified:** 2026-12-24, at commit bed8b0a9
**Status:** gaps_found
**Re-verification:** Yes. The report of 2026-12-22 was `passed`, 8/8, and later changes to covered files made it stale.

One defect breaks SC1. A forked skill or command that names a plugin agent runs as `general-purpose` when the plugin also has a skill or command with the agent's name. The later phases did not cause it: the reference rewrite already reached the frontmatter when the earlier report passed, and that report missed it. The rest of the goal holds.

## Re-verification

- **What changed.** Commits after 50227498 edited covered files: the staging of skills and commands (D-RG17-09), `*` and `mcp__*` in tool limits and the agent hook's guard (D-RG17-06), agent memory in a fork's agent copy (D-RG15-01), the scope-roots rule at the start points (main, D-SI-01), and MCP tool hooks, search, and workflow folders in shared files. `run-fork.ts`, `fork-launch.ts`, `plugin-agent.ts`, `fork-child.ts`, `fork-plan.ts`, `subagent-bus.ts`, the two fork edge modules, `pi-subagents-need.ts`, and the three fork feature files did not change.
- **What was traced again.** How `context`, `agent`, and `background` pass through staging to the runner; `launchRules` and the child judge under `*` and `mcp__*`; `hook-guard.ts`; `pluginAgentCopy` with a `memory` mapping; the project-trust answer at the four start points; every `needsPiSubagents` call site; and the Escape scenario, because `features/lib/pi-tui.ts` changed.
- **What was run.** See Behavioral Spot-Checks.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (FMRUN-04): a `context: fork` skill runs its body as the task of a child of the agent type that `agent` names. The child runs in the background by default. With `background: false` the run waits for the result. | ✗ FAILED | The lanes work: 35 fork scenarios pass. The agent type does not always hold. With a namesake, the staged `agent` value is rewritten and the child is `general-purpose`. See Gaps Summary. |
| 2 | SC2 (FMRUN-04): `Explore`, `Plan`, and `general-purpose` use the recorded mapping. Without pi-subagents the body runs in the main session and a notice says so. | ✓ VERIFIED | The three names hold no colon, so no rewrite reaches them. `plugin-agent.ts` did not change. The fork scenarios and `plugin-agent.test.ts` pass. `Plan` has unit tests only. |
| 3 | SC3 (HTYP-08), background lane: a child that a skill starts carries a marker, and a chain stops at the recorded depth limit with a notice. | ✓ VERIFIED | `run-fork.ts` and `fork-plan.ts` did not change. The limit is one level (D-RG6-06). The scenarios and the `HTYP-08` cases pass. |
| 4 | SC3 (HTYP-08), waiting lane: the same marker and notice. | PASSED (override) | Override: carried from the earlier report (commit f9dcd86e, `06-UAT.md` test 2). Its reason still holds: `fork-child.ts` did not change and registers no fork start point. |
| 5 | SC4a: install no longer warns that `context`, `agent`, or `background` is dropped, and a plugin whose skills fork is marked when pi-subagents is missing. | ✓ VERIFIED | `UNHONORED_FIELDS` is `paths` for a skill, and `hooks` and `paths` for a command. Every `needsPiSubagents` call still passes `forkCount`, and both stage modules still count forks from the staged frontmatter. |
| 6 | SC4b: each behavior has a cucumber scenario that fails without the change. | ✓ VERIFIED | The three feature files are unchanged, and their 35 scenarios pass. I did not repeat the red runs. |
| 7 | The fork's limits hold, and a fork never runs unlimited or under another agent. | ✗ FAILED (partial) | The skill's and the run's limits hold, `*` and `mcp__*` included (`fork-child.test.ts`). But the namesake case runs under another agent and loses that agent's tools list. |
| 8 | In the terminal, a lone Escape stops a waiting typed fork, the footer says so, and the listener goes at every end. | ✓ VERIFIED | The Scenario Outline at `features/skill/fork.feature:851` passed again in a real pseudoterminal with the changed `pi-tui.ts`. `fork-wait-ui.ts` did not change. |

**Score:** 6/8 truths verified (0 present, behavior-unverified; 1 by override). Truths 1 and 7 fail for one cause.

### Truths that a later decision changed

| Decision | New truth |
| --- | --- |
| D-RG17-06 | `*` in `disallowed-tools` refuses every tool call of a fork, and `mcp__*` every MCP call. The launch of an agent hook holds the rules that `*` stands for, so its child keeps the result tool. |
| D-RG17-09 | A skill or command whose frontmatter YAML refuses is repaired, so its `context`, `agent`, and `background` now apply. A filled value that would change the keys or the limits refuses the install. |
| D-RG15-01 | The fork's copy of a plugin agent with `memory` has no notes and keeps `Write`, `Edit`, and `Read`. |
| D-RG8-01, D-RG8-06 | A typed line of a `user-invocable: false` skill or command is refused before any fork. A model's read of a skill with `disable-model-invocation: true` starts no fork. |

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | The hook half of HTYP-08 | Phase 13 | Built. `13-VERIFICATION.md` judges it. |

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts

`verify.artifacts` passes for all ten plans (37 of 37). `fork-child.ts` is still not in `pi.extensions`.

### Key Link Verification

The links of the earlier report still hold by import and call. Of the files that carry them, only the four start points and `index.ts` changed, and each still reaches the runner: `index.ts` builds it, and the typed and model starts call `runTypedFork` or `forks.run`. The fork scenarios exercise every start point.

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| Fork result message | `end.text` | pi-subagents' delegation response | Yes | ✓ FLOWING |
| Child's limits | `rules` | The skill's `disallowed-tools` and the open run's limits | Yes | ✓ FLOWING |
| Child's agent | `frontmatter.agent` | The staged file | Not the author's value when a namesake exists | ✗ FAILED |
| `forkCount` | Staging results | Stage code of skills and commands | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| The three fork feature files | `npm run test:cucumber:profile -- --profile adapter features/skill/fork.feature features/slash-command/fork.feature features/slash-command/fork-background.feature` | 35 of 35 scenarios passed | ✓ PASS |
| Fork runner, launch, agent, hook guard | `node --import scripts/isolated-pi-home.mjs --test test/orchestrators/fork/{run-fork,fork-launch,plugin-agent,hook-guard}.test.ts` | 205 pass, 0 fail | ✓ PASS |
| Child entry and agent copy | the same over `test/fork-child.test.ts` and `test/domain/fork-agent.test.ts` | 53 pass, 0 fail | ✓ PASS |
| Staging, start points, limits, bus, Escape units | the same over `test/domain/{fork-plan,skill-tokens,components/hooks/pi-subagents-need}`, `test/edge/{fork-wait-ui,fork-output,skill-read,skill-aliases,command-invocation,command-tool}`, `test/platform/subagent-bus`, `test/orchestrators/run-settings/tool-limits`, `test/bridges/skills/stage`, `test/bridges/commands/staged-command` | exit 0 | ✓ PASS |
| Agent value with a namesake, rewrite only | a probe of `rewriteMarkdownReferences` and `forkFrontmatterOf` | no namesake `demo:reviewer`; skill namesake `/skill:demo-reviewer`; command namesake `/demo:reviewer` | ✗ FAIL |
| Agent value with a namesake, end to end | In a copy of the tree, the scenario "A typed skill that forks to a plugin agent runs in a child with that agent's tools", plus one added command `reviewer` | The copy of the original passed. With the command added, `Then the model call 1 is not offered the tool "bash"` failed: the child was offered `bash` | ✗ FAIL |

The full checks of 222c0896, the last source change, are not mine. Its logs show exit 0 for the static checks, unpaired tests, integration, and direct coverage, and 3459 of 3459 adapter and 271 of 271 builtin scenarios on the second cucumber run (the first run had one failure).

### Probe Execution

Step 7c: SKIPPED. The plans declare no probe script.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
| --- | --- | --- | --- |
| FMRUN-04 | 06-01 to 06-10 | ✗ BLOCKED in part | The lanes, the built-in types, and the fallback hold. A named plugin agent does not hold with a namesake. |
| HTYP-08 | 06-01, 06-05, 06-06, 06-09 | ✓ SATISFIED for a child that a skill starts, with the accepted waiting-lane difference | Truths 3 and 4 |

**Closing states.** The HTYP-08 row holds. My evidence does not support state 1 for the FMRUN-04 row until the gap is closed.

### Anti-Patterns Found

No `TBD`, `FIXME`, or `XXX` in the fork, run-settings, staging, or frontmatter modules. The two record-only notes of the earlier report stand: `06-VALIDATION.md` lines 62 and 138 still say that Escape has no scenario, and `06-SECURITY.md` says "the lone Escape byte".

### Notes

The decisions of this milestone were settled autonomously, D-RG6-01 to D-RG6-07 and D-RG17-06 included, and await the maintainer's review. This report approves none of them. The override of truth 4 is the one acceptance that the records give to the maintainer (`06-UAT.md` test 2).

### Human Verification Required

None.

### Gaps Summary

**The `agent` value is rewritten as a skill or command reference.** Install rewrites a plugin's references to its own skills and commands into Pi names (`domain/skill-tokens.ts`). The rewrite reads every frontmatter line except `disallowed-tools`. So in a plugin that has `agents/reviewer.md` and also `commands/reviewer.md` or a skill `reviewer`, this source:

```yaml
context: fork
agent: demo:reviewer
```

is staged as `agent: /demo:reviewer` or `agent: /skill:demo-reviewer`. `resolveForkAgent` matches no agent and runs `general-purpose`. The user sees no notice. The child does not get the agent's prompt, and it gets every tool in place of the agent's `tools` list. In the end-to-end run, an agent limited to `Read` gave a child with `bash`. Forked skills and forked commands share the rewrite.

A command or skill that forks to the agent of its own name is a natural way to write a plugin. I did not measure how many published plugins do it.

No decision row allows the rewrite of this value. The guide says that `agent: <plugin>:<agent>` gets a copy of the plugin agent's file.

The likely fix is small: keep the `agent` node as `disallowed-tools` is kept (`topLevelNodeSpan`), and add a case with a namesake. An installed plugin keeps the rewritten value until reinstall or an update to a new version.

---

_Verified: 2026-12-24_
_Verifier: Claude (gsd-verifier)_
