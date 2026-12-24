---
phase: 16-hooks-for-a-typed-shell-line
verified: 2026-12-24T11:40:31Z
status: passed
score: 7/7 must-haves verified
covered_files:
  - ".planning/phases/16-hooks-for-a-typed-shell-line/16-01-PLAN.md"
  - ".planning/phases/16-hooks-for-a-typed-shell-line/16-01-SUMMARY.md"
  - ".planning/phases/16-hooks-for-a-typed-shell-line/16-CONTEXT.md"
  - ".planning/phases/16-hooks-for-a-typed-shell-line/16-REVIEW.md"
  - ".planning/phases/16-hooks-for-a-typed-shell-line/16-SECURITY.md"
  - ".planning/phases/16-hooks-for-a-typed-shell-line/16-UPSTREAM-PROBE.md"
  - "docs/competitive-analysis/pi-code-areas.md"
  - "docs/competitive-analysis/pi-code.md"
  - "docs/hooks-compatibility.md"
  - "docs/research/claude-hooks-vs-pi-events.md"
  - "docs/research/claude-typed-shell-lines.md"
  - "features/hook/shell-line.feature"
  - "features/step_definitions/session.steps.ts"
covered_digest: "v4:sha256:515a9a8cee34a89f78903e4b1f9e613bbfcbb2c4b0012482bed69b298d19d4e2"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 7/7
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 16: Hooks for a Typed Shell Line Verification Report

**Phase goal:** Evidence settles whether Claude Code runs `PreToolUse` and `PostToolUse` hooks for a shell line that the user types with `!`, and the extension does the same.
**Verified:** 2026-12-24T11:40:31Z, at `cc5382c3`
**Status:** passed, 7/7, with 3 flagged prohibitions (see below)
**Re-verification:** Yes, because later phases edited covered files

The goal still holds. The recorded probe says that Claude Code runs no hook for the line, and the extension runs none. The phase adds no extension code, as criterion 3 allows.

D-RG16-01 was settled autonomously and waits for the maintainer's review. This report does not treat it as approved.

## Re-verification note

**What changed** between the previous report (`7ad8e8ac`) and `bed8b0a9`: three covered documents, `docs/hooks-compatibility.md`, `docs/research/claude-hooks-vs-pi-events.md` and `docs/competitive-analysis/pi-code.md`. The guide's "Typed shell lines" section is the same text. The scenario, its step file, the evidence page and the upstream probe did not change. No later decision amends D-RG16-01.

**Traced again:** SC3 and P1 on the current source, and P5 and P6 on the changed documents. The other truths got a check that their evidence still exists.

## Third refresh (`bed8b0a9` to `cc5382c3`)

One covered file changed, `docs/hooks-compatibility.md`: five paragraphs, mostly on the install reports for a skill's hooks (`3dea803b`, D-RG17-12). Fixes also changed extension files outside the covered list.

**Traced again:** SC3 and P1 (no file under `extensions/` names `user_bash`, and no changed line there adds a `pi.on` call), and P5 and P6 (no changed hunk is in "Typed shell lines", and no changed line under `docs/` names a `!` line or HEVT-10). The other truths and the three prohibition verdicts carry over from `bed8b0a9`. I ran no test: the full check at `cc5382c3`, run by the caller, includes the scenario.

## Goal achievement

### Observable truths

`SC` rows are the roadmap success criteria. `P` rows are the `must_haves.truths` of plan 16-01. P1 restates SC3 and is merged into it.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | A recorded probe or binary read answers the question, and HEVT-10 closes in the state that the evidence gives | VERIFIED | `16-UPSTREAM-PROBE.md`, run b1 of Claude Code 2.1.348. HEVT-10 is ticked, names state 2, D-RG16-01 and the evidence page, and its row reads Complete |
| SC2 | If Claude Code runs the hooks, they run on `user_bash` | Not applicable | Claude Code runs none. Not counted in the score |
| SC3, P1 | The evidence is recorded and a `!` line runs no tool hook. The output reaches the model with the next prompt, and the same guard blocks the model's own call | VERIFIED | No file under `extensions/` subscribes to `user_bash` or names it. `shell-line.feature` passed in this run |
| P2 | The decision has a row in PROJECT.md that waits for review and links the evidence page | VERIFIED | `.planning/PROJECT.md:3116`, "pending the maintainer's review" |
| P3 | The evidence page says what was run, seen and not verified, and names no path of the probe machine | VERIFIED | `docs/research/claude-typed-shell-lines.md` did not change. A search for home, temporary and account paths finds nothing |
| P4 | HEVT-10 is closed in state 2 | VERIFIED | D-RG16-01 has its row, and "Closing states" names the scenario and the decision |
| P5 | The guide states the rule, the missing reply and `Stop`, `!!`, and print and JSON mode | VERIFIED | `docs/hooks-compatibility.md`, "Typed shell lines". In the installed Pi 1.9.1, `interactive-mode.js:2869-2885` takes the line before the prompt path, and `print-mode.js` has no `!` rule |
| P6 | No page under `docs/` says that Claude Code has no `!` line, or that HEVT-10 is open | VERIFIED | A search of `docs/` finds only the corrected note and the event map row |

**Score:** 7/7 truths verified. None failed, none is uncertain, and none is present with its behavior unverified.

### Required artifacts

`verify.artifacts` exits 0 with 6 of 6 passed. The scenario and its step are substantive: the step types the line in a real Pi terminal, waits for the output, then records one turn that includes the line.

### Key link verification

`verify.key-links` exits 0 with 4 of 4 wired.

### Data-flow trace

Not applicable. The phase renders no new data.

## Failing controls

This is from the previous run. I did not run it again, because the scenario, its step and the event router's subscriptions for these events did not change.

| Change | Result |
| --- | --- |
| A `user_bash` handler that runs the `UserPromptExpansion`, `PostToolUse` and `PostToolUseFailure` hooks, in a copy | Failed at "the hooks record these runs", with one extra run of each |

## Checks run

| Check | Result |
| --- | --- |
| `features/hook/shell-line.feature`, adapter profile | 1 scenario passed, 14 steps |
| `verify.artifacts`, `verify.key-links` | 6/6 and 4/4 |
| Full checks at `222c0896`, run by the caller, logs read | integration, unpaired, static and coverage exit 0. Second cucumber run: 3,459 adapter and 271 builtin passed. The first had 1 failure in `failure-messages.feature`. Later commits changed documents only |
| Full check at `cc5382c3`, run by the caller, logs read | integration, unpaired, static, coverage and cucumber exit 0: 3,464 adapter and 271 builtin scenarios passed |

No plan names a shell probe. I did not run Claude Code again: criterion 1 asks for a recorded probe, and this run made no model call.

## Flagged prohibitions

**3 prohibitions are unverified-prohibition: human review recommended.** The verdict is mine from a search and reading, and it is not authoritative.

| Prohibition | Tier | Verdict | What I read |
| --- | --- | --- | --- |
| No extension file subscribes to `user_bash` or names it | test, partly enforced | Holds | A search of `extensions/` finds nothing. The scenario fails when a handler runs one of its five events. No gate bans the name, so a handler that runs no hook, or only another event, would pass |
| No document says that the injected `!` commands of a skill or command run a tool hook | judgment | Holds | The guide says that no `PreToolUse` hook runs for them |
| No item of the probe's "Not verified" list is shown as seen | judgment | Holds | The evidence page did not change |

## Requirements coverage

| Requirement | Source | Status | Evidence |
| --- | --- | --- | --- |
| HEVT-10 | Plan 16-01 | SATISFIED | SC1 and SC3. Closed in state 2 by D-RG16-01, pending the maintainer's review |

REQUIREMENTS.md maps no other ID to this phase. The HEVT-10 row of "Closing states" is supported.

## Notes

None blocks the goal.

1. **Decision pending.** D-RG16-01 waits for the maintainer's review.
2. **Version.** The roadmap asks about Claude Code 2.1.346. The probe ran 2.1.348.
3. **Scope of the guard.** It checks five events. The wider claim "no hook runs" rests on the absence of any `user_bash` subscription.
4. **Not pinned by a scenario.** The `!!` line, and the print, JSON and RPC prompts, rest on one-off Pi runs and on Pi's source.
5. **Closed since the previous report.** The guide now has rows for `PreSkillShellCommand` and `Interrupt`, both unsupported. That was the item deferred to Phase 17.

## Human verification required

None. Each success criterion was shown on this machine. The flagged prohibitions and the pending decision are for the maintainer's review.

## Gaps summary

No gaps.

---

_Verified: 2026-12-24T11:40:31Z_
_Verifier: Claude (gsd-verifier)_
