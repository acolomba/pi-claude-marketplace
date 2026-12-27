---
phase: 03-release-check
verified: 2026-12-27T00:22:19Z
status: human_needed
score: 12/12 must-haves verified
behavior_unverified: 0
overrides_applied: 0
covered_files:
  - ".agents/skills/claude-code-compat-research/SKILL.md"
  - ".agents/skills/local-verification/SKILL.md"
  - ".agents/skills/local-verification/rules/commands.md"
  - ".github/workflows/canary-claude-code.yml"
  - ".github/workflows/ci.yml"
  - ".planning/codebase/CONCERNS.md"
  - ".planning/codebase/INTEGRATIONS.md"
  - ".planning/codebase/STACK.md"
  - ".planning/codebase/STRUCTURE.md"
  - ".planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md"
  - ".planning/phases/03-release-check/03-01-PLAN.md"
  - ".planning/phases/03-release-check/03-01-SUMMARY.md"
  - ".planning/phases/03-release-check/03-02-PLAN.md"
  - ".planning/phases/03-release-check/03-02-SUMMARY.md"
  - ".planning/phases/03-release-check/03-03-PLAN.md"
  - ".planning/phases/03-release-check/03-03-SUMMARY.md"
  - ".pre-commit-config.yaml"
  - "docs/agents-compatibility.md"
  - "docs/parity/README.md"
  - "docs/parity/agents.md"
  - "docs/parity/commands.md"
  - "docs/parity/hook-handlers.md"
  - "docs/parity/manifest.md"
  - "docs/parity/mcp-servers.md"
  - "docs/parity/plugin-components.md"
  - "docs/parity/settings-and-variables.md"
  - "package.json"
  - "parity/agents.json"
  - "parity/commands.json"
  - "parity/hook-handlers.json"
  - "parity/manifest.json"
  - "parity/mcp-servers.json"
  - "parity/plugin-components.json"
  - "parity/settings-and-variables.json"
  - "scripts/check-claude-code-release.mjs"
  - "scripts/check-parity-ledger.mjs"
  - "scripts/claude-code-download.mjs"
  - "scripts/claude-code-families.mjs"
  - "scripts/claude-code-pages.mjs"
  - "scripts/claude-code-release.json"
  - "scripts/claude-code-report.mjs"
  - "scripts/claude-code-types.mjs"
covered_digest: "v4:sha256:d01ffad1c0d3c81a5c1114a9b79e1ef738ed0d8aa5f2464f7b5eacd7ab46e560"
re_verification:
  previous_status: gaps_found
  previous_score: 10/12
  gaps_closed:
    - "Each capability that the first run finds and the ledger lacked has a row with a state before Phase 4 starts (roadmap criterion 4)"
    - "Each name with no row that the check accepts stands in scripts/claude-code-release.json with a true reason"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Accept or reject the common reason of the 147 settings in scripts/claude-code-release.json that 'neither name nor limit a part of a plugin'. unverified-prohibition -- human review recommended (plan 03-03)."
    expected: "A yes, or the names that need a row or a standsIn row. Look first at spinnerTipsEnabled, spinnerTipsOverride, cleanupPeriodDays, and syntaxHighlightingDisabled."
    why_human: "No command can prove that a reason is true. The verifier read 40 of the 147 entries and searched the documentation for the rest. A wrong reason leaves the check green about that setting, and a change of its text is never shown."
---

# Phase 3: Release Check Verification Report

**Phase Goal:** A maintainer learns from a red run that a new Claude Code release has a plugin capability that the ledger does not hold.
**Verified:** 2026-12-27T00:22:19Z at commit `0d3fb4e`
**Status:** human_needed
**Re-verification:** Yes, after the gaps of `5190691`

Both gaps are closed and I found no new one. All 12 truths hold. The status is not `passed` because one prohibition of the plans rests on judgment: whether each accepted difference has a true reason. Nothing needs to be built.

## Goal Achievement

### Observable Truths

| #   | Truth                                                                                                                                                 | Status   | Evidence                                                                                                                                                                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A maintainer starts the check by hand, it also runs on a schedule, and it is green with the release that the ledger was checked against (criterion 1) | VERIFIED | `npm run check:claude-code-release` exits 0 (Claude Code 2.1.358, SDK 0.3.358). The workflow did not change. It has not run on GitHub yet                                                                                                                                                       |
| 2   | A missing or an additional capability is red and named (criterion 2)                                                                                  | VERIFIED | Trials run again, same results                                                                                                                                                                                                                                                                  |
| 3   | An extraction that returns nothing or loses its place is red, in other words than a missing row (criterion 3)                                         | VERIFIED | Trials run again, same results                                                                                                                                                                                                                                                                  |
| 4   | Each capability that the first run finds and the ledger lacked has a row with a state before Phase 4 starts (criterion 4)                             | VERIFIED | `autoMemoryEnabled`, `env`, `sandbox`, and `ultracode` have open PLDG-09 rows that agree with the documentation. `enforceAvailableModels` stands in `setting.key.availableModels`, and `preferredNotifChannel` in `plugin.behavior.mods`. Phase 4 is planned and has not changed a covered file |
| 5   | A changed type or comment of a covered name is red with both texts, and a newer release with no difference is green                                   | VERIFIED | Also for the changed names: a changed comment of five of them, and a changed type of one, are red                                                                                                                                                                                               |
| 6   | An SDK older than the newest Claude Code is red with its own message                                                                                  | VERIFIED | Trial run again                                                                                                                                                                                                                                                                                 |
| 7   | Requests go only to three hosts, carry only an address, and nothing of a package runs                                                                 | VERIFIED | No reader script changed                                                                                                                                                                                                                                                                        |
| 8   | No text of a download reaches the log as a command or the summary as HTML or Markdown                                                                 | VERIFIED | No reader script changed                                                                                                                                                                                                                                                                        |
| 9   | The workflow runs weekly, by hand, and for a change of the check, with `contents: read`, and is no part of `check`, `ci.yml`, or `publish.yml`        | VERIFIED | Unchanged. `npm run lint:workflows` exits 0                                                                                                                                                                                                                                                     |
| 10  | The new rows have states, no state that only the maintainer sets, and the gate counts them                                                            | VERIFIED | 42 rows since `2ca4f3a`: 36 open, 3 shipped-with-limit, 3 shipped. The floor of `settings-and-variables` is 113 and equals its rows. The closed gate refuses 1,053                                                                                                                              |
| 11  | Each accepted difference has a true reason, and a stale entry is a finding                                                                            | VERIFIED | No false reason in my sample. Without a moved name in its group the run is red, and without the stand-in row `plugin.behavior.mods` the entry is stale. The limit of this truth is the human item                                                                                               |
| 12  | Each report counts the rows that nothing compares, the header states the limits, and the skill says what to do with each finding                      | VERIFIED | The report counts 439 of 1,379                                                                                                                                                                                                                                                                  |

**Score:** 12/12 truths verified (0 present, behavior-unverified)

### The Two Gaps

| Asked for                                                                            | Found                                                                                                                                                              |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A row or a covering row for `autoMemoryEnabled`, `enforceAvailableModels`, `sandbox` | Done. With each new row taken out of a copy, the run is red and names it                                                                                           |
| The doubtful ones decided                                                            | `env` and `ultracode` have rows, `preferredNotifChannel` has a stand-in, `syntaxHighlightingDisabled` stays                                                        |
| The limit of `frontmatter.agent.memory` names the setting                            | Done, also in `docs/agents-compatibility.md`                                                                                                                       |
| Pages, floors, maintainer's list                                                     | `check:parity` exits 0. The 1,379 rows, the 119 "not applicable" and 27 "deferred" IDs, and the 1,053 agree with the ledger. One other number is wrong (see below) |
| A second reading of the group                                                        | Recorded in `03-REVIEW-DISPOSITION.md`                                                                                                                             |

### Settings Sample

I read 13 more entries of my choice in the settings reference: `spinnerTipsEnabled`, `spinnerTipsOverride`, `cleanupPeriodDays`, `autoContinueAtUsageLimit`, `modelPicker`, `fastMode`, `claudeMd`, `disableArtifact`, `switchModelsOnFlag`, `companyAnnouncements`, `forceRemoteSettingsRefresh`, `idleCompaction`, `taskOutputMaxChars`. I also searched all documentation pages except the changelog, the settings reference, the release notes, and the mod pages for a line that holds one of the unread keys and a plugin part, and read the lines that could matter. With the first run I have read 40 of the 147 entries.

No reason is false. Three need a word:

| Setting                                     | Note                                                                                                                                                                                    |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spinnerTipsEnabled`, `spinnerTipsOverride` | They turn off the spinner tip that the `relevance` field of a marketplace entry shows. A suggestion is not a part of a plugin, and `marketplace.entry.relevance` is declined (D-CPL-05) |
| `cleanupPeriodDays`                         | When an administrator replaces a marketplace, it limits how long the set-aside data of its plugins stays. The ledger declines rules of an administrator                                 |

`syntaxHighlightingDisabled` stays doubtful. `manifest.plugin.syntaxHighlighting` adds a language to the colors that this setting turns off. No page says that the setting reaches the language of a plugin. `theme` stands in a `standsIn` group for the same kind of link, so moving it there would cost one line.

`autoContinueAtUsageLimit` turns off the wait that `workflow.behavior.wait-at-a-usage-limit` holds. It is a setting of the session and names no part of a plugin.

### Required Artifacts and Key Links

The fix changed data, one floor number, and documents. The artifacts and links of the first run are unchanged: all artifacts of the three plans pass, and the one key-link pattern that wants 105 rows now meets 113.

### Behavioral Spot-Checks

| Behavior                           | Command                             | Result                                 | Status              |
| ---------------------------------- | ----------------------------------- | -------------------------------------- | ------------------- |
| Green on the newest release        | `npm run check:claude-code-release` | exit 0, 0 findings                     | PASS                |
| Parity gate                        | `npm run check:parity`              | exit 0                                 | PASS                |
| Closed form                        | `npm run check:parity:closed`       | 1,053 findings                         | PASS (expected red) |
| Static checks of the changed files | ESLint, Prettier, `lint:workflows`  | exit 0                                 | PASS                |
| The 26 trials of the first run     | scratch copies                      | same results                           | PASS                |
| 13 new trials against the fix      | scratch copies                      | 1 control green, 12 planted faults red | PASS                |

No behavioral suite was started. No fault was planted in the repository.

### Limits That the Run Keeps

Decided in `03-CONTEXT.md` or written in the header of the script, so none is a gap.

- A new variable never turns the run red (`env.var`, `hook.env` are compared in one direction).
- A removed tool is not seen.
- 439 rows are compared with nothing, and 45 more only as a part of a name.
- A name with no row and no `standsIn` gets no comparison of its text. This holds for the 147 settings.
- A new field of a tool that the hooks page holds in prose only is not seen.

### Requirements Coverage

| Requirement | Source Plan         | Description                                                                                                                          | Status    | Evidence                                                  |
| ----------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------- | --------------------------------------------------------- |
| PLDG-04     | 03-01, 03-02, 03-03 | A scheduled check turns red on a capability that the ledger does not hold or that the release lost, and fails on an empty extraction | SATISFIED | Truths 1 to 6. The schedule starts to run after the merge |

No requirement of Phase 3 is without a plan.

### Judgment Prohibitions

These verdicts are mine and not authoritative. Six rest on a trial, the code, or a count. One rests on a sample and is flagged.

| Plan  | Prohibition                                                                                     | Verdict                                                                  | Evidence                                                                                                                                                                                                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 03-01 | No green run when a source could not be read, and no lost source worded as a missing row        | Held                                                                     | Trials of criterion 3. A lost changelog is a note by design                                                                                                                                                                                                                            |
| 03-01 | Nothing of a downloaded package runs                                                            | Held                                                                     | Code read and search                                                                                                                                                                                                                                                                   |
| 03-01 | No request names this project or a person                                                       | Held                                                                     | The one `fetch` call passes no header                                                                                                                                                                                                                                                  |
| 03-02 | No row is shipped unless a cited scenario fails without the capability                          | Held, by reading                                                         | The six rows that became shipped or shipped-with-limit are the `--scope` rows. Their cited scenarios assert the result of the named scope. The default of `prune` (`options.scope ?? "user"`) is asserted by "Pruning without a scope prunes the user scope alone". I ran none of them |
| 03-02 | No state that only the maintainer sets                                                          | Held                                                                     | The new rows are open or shipped                                                                                                                                                                                                                                                       |
| 03-03 | No green run through a lower floor, a left-out family, or an exception whose reason is not true | No violation found. `unverified-prohibition -- human review recommended` | The exceptions cannot all be proved true                                                                                                                                                                                                                                               |
| 03-03 | No green run presented as a comparison of rows that it did not compare                          | Held                                                                     | The report counts 439 rows and the parts                                                                                                                                                                                                                                               |

### Advisory (New Scope, Unevidenced)

None.

### Anti-Patterns Found

| File                                                                              | Line           | Pattern              | Severity | Impact                                                                                                                               |
| --------------------------------------------------------------------------------- | -------------- | -------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `.planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md` | last paragraph | "41 rows came later" | Info     | The number is 42 (1,379 minus the 1,337 of the map). It was 37 for 38 before the fix, which my first report missed. No gate reads it |

### Human Verification Required

### 1. The common reason of 147 settings

**Test:** Accept or reject the group of `scripts/claude-code-release.json` with the reason "the setting neither names nor limits a part of a plugin".
**Expected:** A yes, or the names that need a row or a `standsIn` row. Look first at `spinnerTipsEnabled`, `spinnerTipsOverride`, `cleanupPeriodDays`, and `syntaxHighlightingDisabled`.
**Why human:** No command can prove that a reason is true. I read 40 of the 147 entries and searched the documentation for the rest.

### To Look At on the Pull Request

No criterion rests only on these, so none is a human check that stops the phase.

- The run of "Canary (Claude Code release)" for the pull request.
- After the merge, one start by hand from the default branch. GitHub reads `schedule` and `workflow_dispatch` from there only.
- trufflehog was skipped in the commits of this session, and the `pre-commit` job of `lint.yml` runs it.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-27T00:22:19Z_
_Verifier: Claude (gsd-verifier)_
