---
phase: "3"
slug: "release-check"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-26"
---

# Phase 3 -- Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
| --- | --- |
| **Framework** | The release check itself, over the real release and the real ledger, and trials in scratch copies. The project forbids a committed planted fault for a gate |
| **Config file** | none |
| **Quick run command** | `npm run check:claude-code-release` |
| **Full suite command** | `npm run check`, which does not hold the release check (D-CPL3-07) |
| **Estimated runtime** | 2 seconds for the release check, which needs the network, and 30 seconds for the 39 trials |

---

## Sampling Rate

- **After every task commit:** `npm run check:claude-code-release`, `npm run check:parity`, `npx eslint scripts --max-warnings 0`, `npm run fallow`
- **After every plan wave:** `npm run check:merge`, and the trials of the plans of this wave
- **Before `/gsd-verify-work`:** `npm run check`, one run of the release check, and all 39 trials
- **Max feedback latency:** 60 seconds

After the first wave, the release check covers the hook events only, so it is green before the ledger holds the 33 new rows. The third plan compares the other families.

A container with no IPv6 fails two cases of `test/platform/http-hook-request.test.ts` (`[::1]` and `[::ffff:127.0.0.1]`), on the unchanged code too. There, run the parts of the check one by one and confirm that only these two cases fail. CI has IPv6.

A page of the documentation has no version, and a release appears almost every day. So a red run of the release check can come from outside this repository. The section `<when_a_release_is_newer>` of the first and of the third plan says what to do then.

---

## Per-Task Verification Map

The trials stand in the plan files, and `<tested_texts>` there says how to take them. S is a folder that `npm run check:claude-code-release -- --save S` filled. T-03-SC stands in each plan: no plan installs a package.

| Task | Requirement | Behavior | Test Type | Automated Command | Threats | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 03-01, 1 | PLDG-04 | A run over the real release is green, and a row taken out of the ledger is red and named | live run, trial in a scratch copy | `npm run check:claude-code-release`, and the same with `--root <copy>` | T-03-01, T-03-02, T-03-05, T-03-08, T-03-09 | pending |
| 03-01, 2 | PLDG-04 | A source that cannot be read is red in its own words, and text of a download is harmless in the log and in the summary | 15 trials in scratch copies | `node trials-first.mjs S` prints "15 of 15 trials passed" | T-03-03, T-03-04, T-03-07 | pending |
| 03-01, 2 | PLDG-04 | An answer of another host, of another type, with no bytes, or with no end is an error, and a busy server gets two more tries | 12 trials with a stand-in for `fetch` | `node trials-download.mjs` prints "12 of 12 trials passed" | T-03-01, T-03-03, T-03-05 | pending |
| 03-01, 3 | PLDG-04 | The workflow runs each week, by hand, and for a pull request that changes the check | static | `npm run lint:workflows`, and zizmor and yamllint through `pre-commit run --files` | T-03-06 | pending |
| 03-02, 1 | PLDG-04 | Each capability that the first run finds has a row with one state | gate and a script of the plan | `npm run check:parity`, and `node rows-stand.mjs rows-12.json` | T-03-10 to T-03-15 | pending |
| 03-02, 2 | PLDG-04 | Each variable of the 22 has a row or a reason, and the list for the maintainer holds each new question | gate and two scripts of the plan | `npm run check:parity`, `node rows-stand.mjs rows-12.json rows-21.json`, and `node list-fits.mjs` | T-03-10 to T-03-15 | pending |
| 03-03, 1 | PLDG-04 | 28 families agree with the finished ledger, a name that is gone or new is named, and an exception that nothing needs is a finding | live run, 12 trials in scratch copies | `npm run check:claude-code-release`, and `node trials-families.mjs S` prints "12 of 12 trials passed" | T-03-16, T-03-17, T-03-20 to T-03-22 | pending |
| 03-03, 1 | PLDG-04 | A changed type of a name with a row is red until a person raised the baseline | run against the real release 2.1.346 | `npm run check:claude-code-release -- --root <copy with the older baseline>` exits 1 and names the row | T-03-18, T-03-19 | pending |
| 03-03, 2 | PLDG-04 | A person finds what to do with each kind of finding | static | The skill names each title that the scripts print | T-03-23 | pending |

---

## Roadmap Criteria

| Criterion | Command | What it shows |
| --- | --- | --- |
| 1. By hand and on a schedule, green with the release that the ledger was checked against | `npm run check:claude-code-release` | Exit 0 with 28 families |
| 1. The schedule and the run by hand | `grep -c "cron:" .github/workflows/canary-claude-code.yml`, and the same for `workflow_dispatch:` | Both triggers stand in the workflow |
| 2. Red and named in the summary for a missing or an additional capability | `node trials-first.mjs S` | The trials "one event taken out of the ledger", "one invented row", and "a new event in the release" |
| 2. The same for the other families | `node trials-families.mjs S` | The trials "one name taken out of a page" and "one field taken out of the types" |
| 3. Red in other words when an extraction returns nothing or loses its place | `node trials-first.mjs S` and `node trials-families.mjs S` | The trials with an emptied page, a renamed heading, a renamed `HOOK_EVENTS`, a table that shrank, and a renamed setting. None of them shows a title about a missing row |
| 4. Each capability that the first run finds has a row with a state | `npm run check:parity` and `npm run check:claude-code-release` | Both exit 0 with the 33 new rows |

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
| --- | --- | --- | --- |
| The weekly run and the run by hand start on GitHub | PLDG-04 | GitHub reads `schedule` and `workflow_dispatch` from the default branch only | After the merge, start "Canary (Claude Code release)" by hand and read its summary |
| The workflow runs for a pull request that changes the check | PLDG-04 | It needs a pull request | Read the run of that workflow in the pull request of this milestone |
| Each reason of an exception and each state of a new row is true | PLDG-04 | The check matches names, not meaning | Read the 8 groups of `scripts/claude-code-release.json` and the notes of the 33 new rows |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency under 60 seconds
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
