---
phase: 16-hooks-for-a-typed-shell-line
verified: 2026-12-24T00:08:29Z
status: passed
score: 7/7 must-haves verified
covered_files:
  - .planning/phases/16-hooks-for-a-typed-shell-line/16-01-PLAN.md
  - .planning/phases/16-hooks-for-a-typed-shell-line/16-01-SUMMARY.md
  - .planning/phases/16-hooks-for-a-typed-shell-line/16-CONTEXT.md
  - .planning/phases/16-hooks-for-a-typed-shell-line/16-REVIEW.md
  - .planning/phases/16-hooks-for-a-typed-shell-line/16-SECURITY.md
  - .planning/phases/16-hooks-for-a-typed-shell-line/16-UPSTREAM-PROBE.md
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/hooks-compatibility.md
  - docs/research/claude-hooks-vs-pi-events.md
  - docs/research/claude-typed-shell-lines.md
  - features/hook/shell-line.feature
  - features/step_definitions/session.steps.ts
covered_digest: "v4:sha256:c671401970e96bcbb6eed893fa7198f1c40ca62cf21fd6533fe07613ed6a9148"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 16: Hooks for a Typed Shell Line Verification Report

**Phase goal:** Evidence settles whether Claude Code runs `PreToolUse` and `PostToolUse` hooks for a shell line that the user types with `!`, and the extension does the same.
**Verified:** 2026-12-24T00:08:29Z, at `7ad8e8ac`
**Status:** passed, 7/7, with 3 flagged prohibitions (see below)
**Re-verification:** No, this is the first verification

The goal is met. The recorded probe says that Claude Code runs no hook for the line, and the extension runs none. The phase adds no extension code, as criterion 3 allows.

D-RG16-01 was settled autonomously and waits for the maintainer's review. This report does not treat it as approved.

## Goal achievement

### Observable truths

`SC` rows are the roadmap success criteria. `P` rows are the `must_haves.truths` of plan 16-01. P1 restates SC3 and is merged into it.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | A recorded probe or binary read answers the question, and HEVT-10 closes in the state that the evidence gives | VERIFIED | `16-UPSTREAM-PROBE.md`, run b1 of Claude Code 2.1.348: no `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, permission, prompt or `PreSkillShellCommand` hook ran for the line. HEVT-10 is ticked, names state 2, D-RG16-01 and the evidence page, and its row reads Complete |
| SC2 | If Claude Code runs the hooks, they run on `user_bash` | Not applicable | Claude Code runs none. Not counted in the score |
| SC3, P1 | The evidence is recorded and a `!` line runs no tool hook. The output reaches the model with the next prompt, and the same guard blocks the model's own call | VERIFIED | No file under `extensions/` names `user_bash`. The scenario passed in this run. It failed against a planted handler (see "Failing controls") |
| P2 | The decision has a row in PROJECT.md that waits for review and links the evidence page | VERIFIED | `.planning/PROJECT.md:3098`, "pending the maintainer's review" |
| P3 | The evidence page says what was run, seen and not verified, and names no path of the probe machine | VERIFIED | `docs/research/claude-typed-shell-lines.md` has the runs, sections 1 to 4 and "Not verified". A search for home, temporary and account paths finds nothing |
| P4 | HEVT-10 is closed in state 2 | VERIFIED | State 2 is "a recorded decision with an ID in PROJECT.md", and D-RG16-01 has its row |
| P5 | The guide states the rule, the missing reply and `Stop`, `!!`, and print and JSON mode | VERIFIED | `docs/hooks-compatibility.md:565-578`. In the installed Pi 1.9.1, `interactive-mode.js:2869-2885` takes the line before the prompt path, and `print-mode.js` has no `!` rule |
| P6 | No page under `docs/` says that Claude Code has no `!` line, or that HEVT-10 is open | VERIFIED | A search of `docs/` finds the corrected note, the event map row and PC-08 as closed |

**Score:** 7/7 truths verified. None failed, none is uncertain, and none is present with its behavior unverified.

### Required artifacts

`verify.artifacts` exits 0 with 6 of 6 passed. The scenario and its step are substantive: the step types the line in a real Pi terminal, waits for the output, then records one turn that includes the line.

### Key link verification

`verify.key-links` exits 0 with 4 of 4 wired.

### Data-flow trace

Not applicable. The phase renders no new data.

## Failing controls

The red run in `16-01-SUMMARY.md` is older than `2f59709d`, which added the `UserPromptExpansion`, `PostToolUse` and `PostToolUseFailure` hooks to the scenario. So I planted a `user_bash` handler that runs these three, and no `PreToolUse`, in a copy of `HEAD` outside the repository.

| Change | Result |
| --- | --- |
| None, in this tree | 1 scenario passed, 14 steps |
| A `user_bash` handler that runs the three added events | Failed at "the hooks record these runs". The difference lists one extra run of each of `PostToolUse`, `PostToolUseFailure` and `UserPromptExpansion` |

So each added hook is live. I removed the copy afterwards.

## Checks run

| Check | Result |
| --- | --- |
| Full `npm run check` at `7ad8e8ac`, run by the caller, logs read | Exit 0 for each part. 3,435 adapter and 268 builtin scenarios, 497 coverage records |
| `features/hook/shell-line.feature`, adapter profile | 1 scenario passed. The tree was unchanged |
| The same scenario against the planted handler | Failed, as above |
| `verify.artifacts`, `verify.key-links` | 6/6 and 4/4 |
| `TBD`, `FIXME`, `XXX`, `TODO` and `@skip` in added lines of the scenario, step, guide and evidence page | None |
| `package.json`, the lock, `scripts/`, `test/integration/` since `ef12a1ec` | Unchanged |

No plan names a shell probe. I did not run Claude Code again: criterion 1 asks for a recorded probe, and this run made no model call.

## Flagged prohibitions

**3 prohibitions are unverified-prohibition: human review recommended.** The verdict is mine from a search and reading, and it is not authoritative.

| Prohibition | Tier | Verdict | What I read |
| --- | --- | --- | --- |
| No extension file subscribes to `user_bash` or names it | test, partly enforced | Holds | A search of `extensions/` finds nothing. The scenario fails when a handler runs one of its five events. No gate bans the name, so a handler that runs no hook, or only another event, would pass |
| No document says that the injected `!` commands of a skill or command run a tool hook | judgment | Holds | The guide and the evidence page say that no `PreToolUse` hook runs for them |
| No item of the probe's "Not verified" list is shown as seen | judgment | Holds | The page lists the same four items, and says that no run used `respondToBashCommands` |

## Requirements coverage

| Requirement | Source | Status | Evidence |
| --- | --- | --- | --- |
| HEVT-10 | Plan 16-01 | SATISFIED | SC1 and SC3. Closed in state 2 by D-RG16-01, pending the maintainer's review |

REQUIREMENTS.md maps no other ID to this phase.

## Deferred items

| Item | Addressed in | Evidence |
| --- | --- | --- |
| The event table and status groups of the guide have no row for `PreSkillShellCommand` or `Interrupt`, although "Typed shell lines" links there (16-REVIEW IN-02) | Phase 17 | `17-CONTEXT.md:73`, uncommitted at this time: "Both need a row as unsupported" |

## Notes

None blocks the goal.

1. **Decision pending.** D-RG16-01 waits for the maintainer's review.
2. **Version.** The roadmap asks about Claude Code 2.1.346. The probe ran 2.1.348.
3. **Scope of the guard.** It checks five events. The wider claim "no hook runs" rests on the absence of any `user_bash` subscription.
4. **Not pinned by a scenario.** The `!!` line, and the print, JSON and RPC prompts, rest on one-off Pi runs and on Pi's source.

## Human verification required

None. Each success criterion was shown on this machine. The flagged prohibitions and the pending decision are for the maintainer's review.

## Gaps summary

No gaps.

---

_Verified: 2026-12-24T00:08:29Z_
_Verifier: Claude (gsd-verifier)_
