---
phase: 06-forked-skills
verified: 2026-12-18T00:00:00Z
status: human_needed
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
  - "extensions/pi-claude-marketplace/edge/command-invocation.ts"
  - "extensions/pi-claude-marketplace/edge/command-tool.ts"
  - "extensions/pi-claude-marketplace/edge/fork-output.ts"
  - "extensions/pi-claude-marketplace/edge/fork-wait-ui.ts"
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
  - "features/skill/fork.feature"
  - "features/slash-command/fork-background.feature"
  - "features/slash-command/fork.feature"
covered_digest: "v4:sha256:f7654a02d6741db259c8966dc6365c2b25051973548dd05e081091022a1fa4e1"
behavior_unverified: 1
overrides_applied: 1
overrides:
  - must_have: "SC3 (HTYP-08), waiting lane: the same marker and notice"
    reason: "The maintainer accepts that the child of a waiting fork carries no marker and shows no notice. That child loads only fork-child.ts and has no start point for a fork, so the chain already ends at one level (D-RG6-06)."
    accepted_by: "acolomba"
    accepted_at: "2026-12-22T16:00:00Z"
behavior_unverified_items:
  - truth: "In the terminal, a lone Escape stops a waiting typed fork, the footer says so, and the listener goes at every end"
    test: "In a real Pi terminal with pi-subagents installed, type a skill with `context: fork` and `background: false` whose child runs for a while. Press Escape once while it waits."
    expected: "The footer shows `<skill> runs in a child. Press Escape to stop it.` One Escape ends the wait. The conversation holds the typed line and `[Request interrupted by user]`. The footer status goes away. Escape does its normal work again afterwards."
    why_human: "Only a fake terminal input proves the listener today. No scenario can drive terminal input over RPC. The docs say Pi's own Escape does nothing while an input handler waits, but no run drove a real screen."
human_verification:
  - test: "Real terminal Escape on a waiting typed fork (the steps are in behavior_unverified_items)"
    expected: "One Escape stops the fork and the footer status goes away"
    why_human: "No automated test drives a real Pi terminal"
  - test: "Maintainer decision on the depth notice of a waiting fork's child (the human item for success criterion 3). Read D-RG6-06 and the Status row `A fork inside a fork` of docs/skills-commands-compatibility.md. Then either accept the difference (add an override) or ask for a marker and a notice in that lane."
    expected: "The maintainer accepts that a waiting fork's child carries no marker and shows no notice, because it has no start point for a fork, or asks for more."
    why_human: "The text of success criterion 3 asks for a marker and a notice. The code gives both in the background lane only. Whether the waiting lane needs them is the maintainer's call."
---

# Phase 6: Forked Skills Verification Report

**Phase Goal:** With pi-subagents loaded, a skill with `context: fork` runs its body in a child of the agent type that it names, in the background by default, or in the same run with `background: false`. A child that a skill starts cannot start further children without limit.
**Verified:** 2026-12-18
**Status:** human_needed
**Re-verification:** No. Initial verification.

The code does what the goal says. Two items need a person. One is a real-terminal check of Escape. The other is a maintainer decision about a notice that the waiting lane does not give.

The full `npm run check` of HEAD (8574fe9c) is the orchestrator's gate. I did not run it and I make no claim about its result.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (FMRUN-04): a `context: fork` skill runs its body as the task of a child of the agent type that `agent` names. The child runs in the background by default. With `background: false` the run waits for the result. | ✓ VERIFIED | `domain/fork-plan.ts` `forkFrontmatterOf` accepts only the exact value `fork`. `forkLane` gives `background` unless `waits`, `running`, or the mode is print or JSON. `orchestrators/fork/run-fork.ts` `run` takes the waiting lane through `delegated` (a structured delegation) and the background lane through `launched` (an RPC `spawn` with `extensionBindings`). The typed skill path (`edge/skill-aliases.ts` to `runTypedFork`), the typed command path, the model's read of `SKILL.md` (`edge/skill-read.ts`), and `run_plugin_command` (`edge/command-tool.ts`) all call `forks.run`. `index.ts` builds one runner and registers it at all four places. Scenarios: `features/skill/fork.feature` lines 7 (wait), 457 (read), 619 (real background child with pi-subagents' notice), 681 (second start waits), 747 (launch text); `features/slash-command/fork.feature`; `features/slash-command/fork-background.feature` (default background). The wait scenarios load the real pi-subagents. Unit files run by me: `run-fork` 114/114, `subagent-bus` 82/82, `fork-output` 27/27. |
| 2 | SC2 (FMRUN-04): `Explore`, `Plan`, and `general-purpose` use the recorded mapping. Without pi-subagents the body runs in the main session and a notice says so. | ✓ VERIFIED | `domain/fork-agent.ts` holds `generalPurposeAgent`, `exploreAgent`, and `planAgent` (read-only tools `read, grep, find, ls, bash`, own prompts). `orchestrators/fork/plugin-agent.ts` resolves plugin agents through the agents index and falls back to `general-purpose` with one debug line. `run-fork.ts` ends `inline: not-loaded` when registration has no owner or the delegation is unanswered. `edge/fork-output.ts` posts the notice `ran in this session, not in a child.` Scenarios at lines 43 (no pi-subagents), 212 (Explore), 245 (plugin agent), 281 (unknown agent), 651 (default background without pi-subagents). |
| 3 | SC3 (HTYP-08), background lane: a child that a skill starts carries a marker, and a chain stops at the recorded depth limit with a notice. | ✓ VERIFIED | The marker is `PI_SUBAGENT_CHILD=1`, which pi-subagents sets. `run` reads it first through `isSubagentChild`, emits nothing, and returns `inline: child`, so the body runs in the child with the notice `This session is a pi-subagents child, and a child starts no child of its own.` A start of the binding's own skill ends `refused` with Claude Code's text. Tests: `HTYP-08` cases in `run-fork.test.ts` lines 167 to 217 and 730, and the `PI_SUBAGENT_CHILD` value table at line 1177. Scenarios at lines 181 and 570. The depth limit is one level, recorded in D-RG6-06. |
| 4 | SC3 (HTYP-08), waiting lane: the same marker and notice. | ? UNCERTAIN | A waiting fork's child runs in Pi's own process and loads only `fork-child.ts`. It has no marker and shows no notice. It cannot start a fork, because the entry registers no start point, and a fork with limits refuses `Agent`. So the chain ends at one level and the goal sentence holds. The literal text of the criterion (marker, notice) holds only in the background lane. D-RG6-06, AR-06-04, and the compatibility docs name this. The maintainer has not yet reviewed it. See the human item. |
| 5 | SC4a: install no longer warns that `context`, `agent`, or `background` is dropped, and a plugin whose skills fork is marked when pi-subagents is missing. | ✓ VERIFIED | `domain/invocation-frontmatter.ts` `UNHONORED_FIELDS` is `model`, `hooks`, `paths` only. An unknown `context` value gets its own install line. `forkCount` flows from `bridges/skills/stage.ts` and `bridges/commands/stage.ts` through `install-outcome.ts` to the record (`persistence/state-io.ts`) and to `needsPiSubagents` in install, enable, update, list, and info. Scenarios at lines 778, 803, 829. |
| 6 | SC4b: each behavior has a cucumber scenario that fails without the change. | ✓ VERIFIED | 32 scenarios across three feature files cover every path of truths 1, 2, 3, 5, and 7. The VALIDATION table names five behaviors with unit tests only (Escape, the print notice, a refused launch, a reply that never comes, and fail-closed cases inside Pi's process), each with a stated reason. I did not re-run the scenarios or their red state. The orchestrator's run of the suite is the proof. |
| 7 | The fork's limits hold, and a fork never runs unlimited or under another agent. | ✓ VERIFIED | Waiting lane: `fork-child.ts` refuses every call until it reads its launch, judges with Phase 5's judge, and marks the launch. `run-fork.ts` `markWatch` cancels a limited child with no mark at the first update that shows work, and again at the end. A missing entry file fails a limited fork. `launchRules` adds `Agent` and `Workflow` to any non-empty list. Background lane: `index.ts` reads the binding once in a child, joins its rules to the inherited ones, and sets `markForkBindingJudged` last. The entry refuses every call in a limited background child until that mark exists. Bindings over 16,384 bytes fail before anything registers. Tests: `fork-child` 24/24, `fork-launch` 43/43. Scenarios at lines 418, 493, 510, 528, 601, 715. |
| 8 | In the terminal, a lone Escape stops a waiting typed fork, the footer says so, and the listener goes at every end. | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | `edge/fork-wait-ui.ts` is wired: `runTypedFork` opens it and passes its signal as the fork's stop, and closes it in a `finally`. `ctx.ui.onTerminalInput` exists in Pi's types. `fork-wait-ui` tests pass 11/11, but they use a fake terminal. No scenario or run drove a real Pi screen. See the human item. |

**Score:** 6/8 truths verified. One is behavior-unverified (8). One is uncertain (4).

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | The hook half of HTYP-08: a child that a hook starts carries the marker and cannot start children without limit | Phase 13 | ROADMAP Phase 13 success criterion 4 (`.planning/ROADMAP.md` line 494). The phase notes also say Phase 13 reuses the delegation client and the depth marker. |
| 2 | The `model` field of a fork | Phase 7 | 06-CONTEXT.md: Out of this phase. `model` stays in the install warning list. |
| 3 | The rest of FMRUN-08 | Phase 17 | ROADMAP line 96 maps FMRUN-08 to Phase 17. 06-08 closes only the part for `context`, `agent`, and `background`. |

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `domain/fork-plan.ts` | fork frontmatter, lane, task, tool texts | ✓ VERIFIED | 141 lines. Used by the runner and the edge. |
| `domain/fork-agent.ts` | agent mapping and per-fork names | ✓ VERIFIED | 223 lines. Used by `plugin-agent.ts` and `run-fork.ts`. |
| `platform/subagent-bus.ts` | registration, delegation, spawn, async watch | ✓ VERIFIED | 593 lines. Test file 82/82. |
| `orchestrators/fork/run-fork.ts` | the runner | ✓ VERIFIED | 651 lines. Built in `index.ts`. |
| `orchestrators/fork/fork-launch.ts` | launch registry, bindings, marks | ✓ VERIFIED | 274 lines. Used by the runner, the entry, and `index.ts`. |
| `orchestrators/fork/plugin-agent.ts` | agent resolution | ✓ VERIFIED | 165 lines. |
| `fork-child.ts` | the second entry | ✓ VERIFIED | 114 lines. It is in `.fallowrc.json` as an entry and a zone. It is not in `package.json` `pi.extensions`. It ships through the `extensions/pi-claude-marketplace/**` glob. |
| `edge/fork-output.ts`, `edge/fork-wait-ui.ts` | result, notices, Escape | ✓ VERIFIED | Wired in `index.ts` through `registerForkOutput` and `runTypedFork`. |
| `bridges/hooks/observed-subagent.ts` | `SubagentStart` and `SubagentStop` of a fork | ✓ VERIFIED | `createForkHookObserver` is passed to the runner in `index.ts`. |
| `features/skill/fork.feature` and two slash-command features | scenarios | ✓ VERIFIED | 30 scenario titles in the two feature files and 2 in `fork-background.feature`. |
| `docs/research/claude-forked-skills.md` | evidence | ✓ VERIFIED | 242 lines. Two Not verified lists. No machine path found. |
| `.planning/BACKLOG.md` entries | FGCHILDHOOK-01, SAGAP-08, SAGAP-09, corrected SAGAP-01 | ✓ VERIFIED | All four headings found. |
| `.planning/PROJECT.md` rows | D-RG6-01 to D-RG6-07 | ✓ VERIFIED | Each row found. |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `edge/skill-aliases.ts` | `run-fork.ts` | `runTypedFork` awaits `forks.run` | WIRED | line 145 of `fork-output.ts` |
| `edge/skill-read.ts`, `edge/command-tool.ts`, `edge/command-invocation.ts` | `run-fork.ts` | `forks.run` | WIRED | grep found each call |
| `index.ts` | `edge/fork-output.ts` | `registerForkOutput` (renderer and `session_shutdown` to `endAll`) | WIRED | lines 476 to 479 |
| `index.ts` | `fork-launch.ts` | `readForkBinding`, `withForkRules`, `markForkBindingJudged` | WIRED | lines 146 to 150, 503 |
| `fork-child.ts` | `edge/run-settings.ts` | `judgedToolCall` over the launch's rules | WIRED | line 103 |
| `run-fork.ts` | `fork-child.ts` | `FORK_CHILD_ENTRY` in `subagentOnlyExtensions` | WIRED | `childDefinition` |
| install records | `needsPiSubagents` | `record.forkCount` | WIRED | `list-installed-row.ts` line 67, `install-flow-results.ts`, `info.ts` |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| Fork result message | `end.text` | pi-subagents' delegation response through `forkEndOf` | Yes (scenarios with the real pi-subagents) | ✓ FLOWING |
| Background launch line | `asyncId` | `details.asyncId` of pi-subagents' spawn reply | Yes (real-child scenario) | ✓ FLOWING |
| Child's limits | `rules` | the skill's `disallowed-tools` and the open run's limits | Yes (scenarios refuse a tool in both lanes) | ✓ FLOWING |
| `forkCount` | staging results | stage code of skills and commands | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Runner, lanes, depth rule | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/fork/run-fork.test.ts` | 114 pass, 0 fail | ✓ PASS |
| Child entry fails closed | same, `test/fork-child.test.ts` | 24 pass, 0 fail | ✓ PASS |
| Bus client | same, `test/platform/subagent-bus.test.ts` | 82 pass, 0 fail | ✓ PASS |
| Launch registry and bindings | same, `test/orchestrators/fork/fork-launch.test.ts` | 43 pass, 0 fail | ✓ PASS |
| Wait UI | same, `test/edge/fork-wait-ui.test.ts` | 11 pass, 0 fail | ✓ PASS |
| Output | same, `test/edge/fork-output.test.ts` | 27 pass, 0 fail | ✓ PASS |
| Scenario citations in docs | a script read each `features/<dir>/fork*.feature:<line>` cited in `docs/` | 30 citations, each line is a `Scenario:` title | ✓ PASS |

I ran no npm script, no cucumber, no fallow, no eslint, and no tsc, as the orchestrator asked.

### Probe Execution

Step 7c: SKIPPED. The plans declare no probe script.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| FMRUN-04 | 06-01 to 06-10 | A `context: fork` skill runs as the task of a child of the agent type; background by default; `background: false` waits; built-in names follow a mapping; without pi-subagents the body runs in the session with a notice | ✓ SATISFIED | Truths 1, 2, 5, 7 |
| HTYP-08 | 06-01, 06-05, 06-06, 06-09 | A child that a hook or a skill starts cannot start further children without limit; a marker; a recorded depth limit; a notice | ✓ SATISFIED for skills, with the waiting-lane difference of truth 4. The hook half goes to Phase 13 (ROADMAP line 494). | Truth 3 |

All IDs of the plans (FMRUN-04, HTYP-08) appear in REQUIREMENTS.md, and REQUIREMENTS.md maps both to Phase 6. No requirement mapped to Phase 6 lacks a plan. No orphan.

### Anti-Patterns Found

None. I searched the 45 changed extension files, the changed tests, and the changed feature files for `TBD`, `FIXME`, and `XXX`, and found none. I found no `console.*` and no stdio write in the fork modules, so IL-2 holds.

### Named Limits (not gaps)

The skills guide and D-RG6-04 name each of these. I judge that none of them breaks the goal or a requirement.

- Three places where a fork's limits do not hold: a background child under a capability ceiling that denies extensions (AR-06-08), a background child started by the model when the extension is loaded only with `--extension` (AR-06-09), and a child entry that is present but fails to load in a background child that lacks the whole extension (AR-06-10). The waiting lane has a mark check for the last case.
- A typed wait has no time limit of its own (R9).
- No stop of a typed wait in RPC mode (R9).
- No main `Stop` after a waiting typed fork (R8).
- A second start after `/reload` does not wait (R10).
- Print mode shows no result, because Pi gives `-p` no output for an extension (R7). The notice is emitted and the message is posted.
- Plugin hooks and plugin MCP tools do not run in a waiting child (FGCHILDHOOK-01, in the backlog).

### Human Verification Required

#### 1. Escape in a real Pi terminal

**Test:** Install a plugin whose skill has `context: fork` and `background: false`, with pi-subagents loaded, in a real Pi terminal. Type the skill. While the footer shows the wait, press Escape once.
**Expected:** The footer shows `<skill> runs in a child. Press Escape to stop it.` Escape ends the wait. The conversation holds the typed line and `[Request interrupted by user]`. The footer status goes away. Escape works as before afterwards.
**Why human:** The listener is proven only with a fake terminal input. No harness here drives a real screen.

#### 2. The waiting lane has no marker and no notice

**Test:** Read D-RG6-06 and the Status row `A fork inside a fork` in `docs/skills-commands-compatibility.md`.
**Expected:** The maintainer accepts that a waiting fork's child has no marker and shows no notice, since it has no way to start a fork, or asks for a marker and a notice there. To accept, add an `overrides:` entry for success criterion 3.
**Why human:** This is a decision about the wording of the criterion. Every decision of this phase was settled autonomously and waits for review.

### Gaps Summary

There is no gap. The goal holds in the code. Two items wait for a person: the real-terminal Escape, and the waiting-lane notice of HTYP-08.

Two notes for the orchestrator:

- `06-VALIDATION.md` says "All phase behaviors have automated verification" and "Manual-Only: none". That is too strong for Escape in a real terminal. The same file lists Escape under "Behaviors with no scenario", and the guide says only unit tests prove it.
- The ROADMAP line `**Plans**: 10/10 plans executed (0/10 complete)` and the Phase 6 entry in the milestone list are for the completion step to update. I changed neither.

---

_Verified: 2026-12-18_
_Verifier: Claude (gsd-verifier)_
