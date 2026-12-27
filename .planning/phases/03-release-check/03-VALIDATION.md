---
phase: "3"
slug: "release-check"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-26"
---

# Phase 3 -- Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
| --- | --- |
| **Framework** | The release check itself, over the newest release and the real ledger, and trials in scratch copies with the sources of the baseline. The project forbids a committed planted fault for a gate |
| **Config file** | none |
| **Quick run command** | `npm run check:claude-code-release` |
| **Full suite command** | `npm run check`, which does not hold the release check (D-CPL3-07) |
| **Estimated runtime** | 2 seconds for the release check, and 35 seconds for the 49 trials. Both need the network |

---

## Sampling Rate

- **After every task commit:** `npm run check:claude-code-release`, `npm run check:parity`, `npx eslint scripts --max-warnings 0`, `npm run fallow`
- **After every plan wave:** `npm run check:merge`, and the trials of the plans of this wave
- **Before `/gsd-verify-work`:** `npm run check`, one run of the release check, and all 49 trials
- **Max feedback latency:** 60 seconds

After the first wave, the release check covers the hook events only. The third plan compares the other families, with the 34 rows that the second plan added.

A container with no IPv6 fails two cases of `test/platform/http-hook-request.test.ts` (`[::1]` and `[::ffff:127.0.0.1]`), on the unchanged code too. There, run the parts of the check one by one and confirm that only these two cases fail. CI has IPv6.

A release appears almost every day, and its Agent SDK can be late. So a red run of the release check against the newest release can come from outside this repository. Each trial and each run with a planted fault reads the sources of the baseline, Claude Code 2.1.358 with the Agent SDK 0.3.358, so the newest release changes none of them. Only a page of the documentation has no version. A name that a page gained or lost since the baseline changes no trial, but a page with another form does, because the check cannot read it. The section `<when_a_release_is_newer>` of the first and of the third plan says what to do then.

---

## Per-Task Verification Map

The trials and `baseline-sources.mjs` stand in the plan files, and `<tested_texts>` there says how to take them. S is a folder that `node baseline-sources.mjs S` filled with the sources of the baseline. T-03-SC stands in each plan: no plan installs a package.

| Task | Requirement | Behavior | Test Type | Automated Command | Threats | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 03-01, 1 | PLDG-04 | A run over the newest release and one over the release of the baseline are green, and a row taken out of the ledger is red and named | live run, trial in a scratch copy | `npm run check:claude-code-release`, and the same with `--sources S`, then with `--root <copy> --sources S` | T-03-01, T-03-02, T-03-05, T-03-08, T-03-09 | passed |
| 03-01, 2 | PLDG-04 | A source that cannot be read, or that gives fewer names than its own floor, is red in its own words, and text of a download is harmless in the log and in the summary | 16 trials in scratch copies | `node trials-first.mjs S` prints "16 of 16 trials passed" | T-03-03, T-03-04, T-03-07 | passed |
| 03-01, 2 | PLDG-04 | An answer of another host, of another type, with no bytes, with no address, or with no end is an error of the source and stops no report, and a busy server gets two more tries | 13 trials with a stand-in for `fetch` | `node trials-download.mjs` prints "13 of 13 trials passed" | T-03-01, T-03-03, T-03-05 | passed |
| 03-01, 3 | PLDG-04 | The workflow runs each week, by hand, and for a pull request that changes the check | static | `npm run lint:workflows`, and zizmor and yamllint through `pre-commit run --files` | T-03-06 | passed |
| 03-02, 1 | PLDG-04 | Each capability that the first run finds has a row with one state | gate and a script of the plan | `npm run check:parity`, and `node rows-stand.mjs rows-12.json` | T-03-10 to T-03-15 | passed |
| 03-02, 2 | PLDG-04 | Each variable of the 22 has a row or a reason, and the list for the maintainer holds each new question | gate and two scripts of the plan | `npm run check:parity`, `node rows-stand.mjs rows-12.json rows-21.json`, and `node list-fits.mjs` | T-03-10 to T-03-15 | passed |
| 03-03, 1 | PLDG-04 | 28 families agree with the finished ledger, a name that is gone or new is named, an exception that nothing needs is a finding, and the rows that nothing compares are counted | live run, 20 trials in scratch copies | `npm run check:claude-code-release`, and `node trials-families.mjs S` prints "20 of 20 trials passed" | T-03-16, T-03-17, T-03-20 to T-03-22 | passed |
| 03-03, 1 | PLDG-04 | A table, a topic, a table of options, or a type that lost most of its names is red by itself, also when another source of the family still holds them | trials in scratch copies | the same command, with the trials "every table cut to one row, each with a finding of its own", "the options of a command that is not built cut to one row", "a type that lost its fields, with the names still on a page", and "a topic that lost its settings, with the names still in the types" | T-03-17 | passed |
| 03-03, 1 | PLDG-04 | A changed type of a name with a row is red until a person raised the baseline | run with the saved types of the releases 2.1.346 and 2.1.358 | `node baseline-sources.mjs S 0.3.346`, then `npm run check:claude-code-release -- --root <copy with the older baseline> --sources S` exits 1 and names the row | T-03-18, T-03-19 | passed |
| 03-03, 2 | PLDG-04 | A person finds what to do with each kind of finding | static | The skill names each title that the scripts print | T-03-23 | passed |

---

## Roadmap Criteria

| Criterion | Command | What it shows |
| --- | --- | --- |
| 1. By hand and on a schedule, green with the release that the ledger was checked against | `npm run check:claude-code-release` | Exit 0 with 28 families |
| 1. The schedule and the run by hand | `grep -c "cron:" .github/workflows/canary-claude-code.yml`, and the same for `workflow_dispatch:` | Both triggers stand in the workflow |
| 2. Red and named in the summary for a missing or an additional capability | `node trials-first.mjs S` | The trials "one event taken out of the ledger", "one invented row", and "a new event in the release" |
| 2. The same for the other families | `node trials-families.mjs S` | The trials "one name taken out of a page" and "one field taken out of the types" |
| 3. Red in other words when an extraction returns nothing or loses its place | `node trials-first.mjs S` and `node trials-families.mjs S` | The trials with an emptied page, a renamed heading, a table cut to one row while the types hold each name, a renamed `HOOK_EVENTS`, every table cut to one row, a type and a topic that lost their names, and a renamed setting. None of them shows a title about a missing row |
| 4. Each capability that the first run finds has a row with a state | `npm run check:parity` and `npm run check:claude-code-release` | Both exit 0 with the 34 new rows |

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
| --- | --- | --- | --- |
| The weekly run and the run by hand start on GitHub | PLDG-04 | GitHub reads `schedule` and `workflow_dispatch` from the default branch only | After the merge, start "Canary (Claude Code release)" by hand and read its summary |
| The workflow runs for a pull request that changes the check | PLDG-04 | It needs a pull request | Read the run of that workflow in the pull request of this milestone |
| Each reason of an exception and each state of a new row is true | PLDG-04 | The check matches names, not meaning | Read the 8 groups of `scripts/claude-code-release.json` and the notes of the 34 new rows |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency under 60 seconds
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-27

The review and the audit led to 22 more trials of the changed parts, which `03-REVIEW-DISPOSITION.md` names. One of the 20 trials of the third plan, "a renamed setting in the types", now expects a second finding too, because a new setting needs a row or an entry.

`npm run check:merge` passed under gVisor, which gives the container an IPv6 loopback, on `fde26a8`, with 502 coverage records. After it only the scripts of the release check, the ledger, one skill, and documents changed, and `check:static` passed on them in the commit hooks.

`npm run test:cucumber` passed outside gVisor on `5190691`: 3674 scenarios and 285 scenarios. No commit of this phase after it changed the extension or a scenario.
