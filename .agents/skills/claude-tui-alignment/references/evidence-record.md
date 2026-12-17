# Evidence and handoff record

Keep the record with the task's normal planning artifacts or in an ignored local study directory. Do not commit raw recordings by default. A tooling-only PR does not contain the current candidate or its study artifacts.

## Study identity

Record the repository, branch, worktree path, base and candidate SHAs, uncommitted input diff if any, date, OS, Node/Pi/Claude versions, renderer, theme, terminal sizes, fixture setup, and artifact directory. Record how the processes were isolated. Distinguish a passing fixture setup from a passing isolation probe.

Use the actual output of `--version` and the live renderer command. Do not hardcode an onboarding version as evidence. If a version or renderer cannot be determined, write unknown and the reason. A key being accepted by the input endpoint is not proof that the intended screen appeared; wait for its decisive output.

## Command map

Use one row per command or meaningful option combination:

| Command / option       | UI entry and choices | Scope / layer  | Result and return path       | Verified evidence           |
| ---------------------- | -------------------- | -------------- | ---------------------------- | --------------------------- |
| Exact existing command | Tab, action, form    | Actual targets | State, feedback, back/reload | Input sequence and captures |

Include flags, bulk targets, no-scope semantics, filters, failure and recovery routes. Mark a mock route as fixture-only. Help-only exposure is a gap, not a completed UI route. List any deliberate exception and its accepted basis.

## Upstream comparison

Use these statuses: observed, documentation-only, unverified, and inapplicable. An observed difference is not automatically a defect: record the Pi decision or capability gap that explains it. Do not convert missing evidence into a claim that Claude lacks a feature.

| Flow / question  | Upstream status and behavior | Evidence                                                | Pi behavior       | Difference and basis              | Follow-up                          |
| ---------------- | ---------------------------- | ------------------------------------------------------- | ----------------- | --------------------------------- | ---------------------------------- |
| Concrete trigger | Exact observation or unknown | Version, dimensions, inputs, before/after, doc URL/date | Current candidate | Match, accepted choice, or defect | Fix and recheck, or explicit limit |

Cover search Escape and focus, selection versus cursor, details/back, every operation and option, scoped removal, errors/retry, empty/long lists, resize, scrollbar mouse behavior, and reload. Expand the table for the actual command map. A local fixture does not establish remote credentials, downloads, or rate limits.

## Pi differences coverage

Work through [the Pi differences inventory](pi-differences.md) explicitly. For each applicable topic, record the current behavior, decision ID or capability gap, UI route, emitted command, and verified result or untested reason. Include every status, partial consent and hard refusal, per-component support explanations, runtime companions, scopes/layers and removal effects. Give this table to the independent reviewer; a general claim to preserve Pi differences is insufficient.

## Visual comparison

Keep paired captures at the same rows/columns, theme, font, and renderer when possible. Record whether each capture is a live PTY, a passive recording, or a native terminal image. Compare spacing, one-line descriptions, icon alignment, logo visibility, search glyph/focus, scrollbar, feedback placement, and footer truthfulness. Describe missing native-font or OS-pointer evidence honestly.

## Independent review and fixes

Give the reviewer the candidate, command map, accepted Pi differences, and raw upstream evidence. Ask for evidence of the paths exercised and specific findings. Do not give them a blanket claim that the candidate already matches Claude.

| Finding                            | Evidence / reproduction        | Fix             | Final recheck                  |
| ---------------------------------- | ------------------------------ | --------------- | ------------------------------ |
| Concrete behavior or visual defect | Inputs and affected dimensions | Files or change | Reviewer and final observation |

Use a fresh agent for forward-testing the skill itself: supply a realistic task, the skill path, and raw artifacts, without the expected answer or suspected bug. Keep that exercise in disposable resources and inspect what the agent actually produced. A validator passing frontmatter does not validate the workflow.

## Completion

Record executed check commands, exit statuses, candidate SHA/diff, and what each check proves. Separate production behavioral tests, prototype tests, real-PTY checks, and visual review. Reuse a result only under local-verification's rules. Record session exits, owned resource cleanup, and any preview intentionally left running. Report unresolved coverage rather than an unqualified all-flows pass.

For extraction, retain the explicit file allowlist and inspect both `git diff --name-status <base>...HEAD` and the actual diff. Search added tooling and skills for dependencies on the excluded candidate. Start the extracted checkout and run its commands from there; imports that worked only in the prototype branch are an extraction failure. Follow the repository's PR rules and never include untracked decision scratchpads by using blanket staging.
