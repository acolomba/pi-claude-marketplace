---
status: testing
phase: 06-forked-skills
source: [06-VERIFICATION.md]
started: 2026-12-18T20:55:00Z
updated: 2026-12-22T15:30:00Z
---

## Current Test

number: 2
name: Decide whether a waiting fork's child needs a marker and a notice
expected: |
  The maintainer accepts the difference, or asks for a marker and a notice in the waiting lane.
awaiting: user response

## Tests

### 1. Escape stops a waiting typed fork in a real Pi terminal

steps: In a real Pi terminal with pi-subagents installed, install a plugin whose skill has `context: fork` and `background: false` and whose child runs for a while. Type the skill. Press Escape once while it waits.
expected: The footer shows `<skill> runs in a child. Press Escape to stop it.` One Escape ends the wait. The conversation holds the typed line and `[Request interrupted by user]`. The footer status goes away. Escape does its normal work again afterwards.
why_human: Only a fake terminal input proves the listener (`test/edge/fork-wait-ui.test.ts`). No scenario can drive terminal input over RPC.
result: pass (automated at aa5929bd; no person ran it). `features/skill/fork.feature`, "Escape stops a waiting typed fork in the terminal and then works as before", drives Pi in a real pseudoterminal with each of the three forms of Escape that Pi accepts. The first run found that the wait ignored the Kitty protocol and modifyOtherKeys forms, and the commit fixes that.

### 2. Decide whether a waiting fork's child needs a marker and a notice

steps: Read the row D-RG6-06 of `.planning/PROJECT.md` and the Status row "A fork inside a fork" of `docs/skills-commands-compatibility.md`. Success criterion 3 of the phase asks for a marker and a notice when a chain of children stops. A background child has both (`PI_SUBAGENT_CHILD=1`, the child notice, and the refusal of the fork's own skill). A waiting fork's child loads only `fork-child.ts`: it cannot start a fork, so the chain ends at one level, but it carries no marker and shows no notice.
expected: The maintainer accepts the difference (then add an `overrides:` entry for success criterion 3 to `06-VERIFICATION.md`), or asks for a marker and a notice in the waiting lane.
why_human: Whether the waiting lane must match the criterion's wording is the maintainer's call.
result: [pending]

## Summary

total: 2
passed: 1
issues: 0
pending: 1
skipped: 0
blocked: 0

## Gaps
