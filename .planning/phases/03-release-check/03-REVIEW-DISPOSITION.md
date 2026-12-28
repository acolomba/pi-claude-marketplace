---
phase: 03
review: 03-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "A new setting for plugins stays green when Claude Code files it under one of 14 other topics"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "A changed type or comment of `Settings.hooks` is never reported"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "A new or removed part of a known name stays green, and the header names only the invented row"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "The report cuts most changed texts, and the skill tells a person to \"read both texts\""
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "The changelog part drops entries about agents, and then says that no entry names a part of a plugin"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "The reason \"Only the changelog names it\" is not true for `manifest.plugin.settings`"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "A row of an event that does not exist passes when its field is a common one"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "The note \"The baseline can be raised\" also stands beside \"the changelog has no section yet\""
  - id: IN-03
    severity: info
    disposition: fixed
    title: "A release that is older than the baseline gives no word about it"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "Improvements are counted as \"entries about repairs\""
---

# Phase 3 -- what became of the review findings

Each finding was checked first, and all ten hold. A trial in a scratch copy planted the fault of each finding, except WR-06, which corrects a sentence. The old code failed each of these trials, and the new code passes them. No planted fault is committed.

| Finding | Commit | What changed |
| --- | --- | --- |
| WR-01 | `ca06d22`, `6e463e7` | Each key of the settings index, of any topic, needs a row or an entry with a reason in `scripts/claude-code-release.json`. Four settings got a row: `bashEditDiffEnabled`, `availableModels`, `maxEffortLevel`, and `additionalMarketplaces` |
| WR-02 | `6e463e7` | The check compares the text of a name without a row when `standsIn` names the row that covers it. So a new comment or type of `Settings.hooks` is a finding |
| WR-03 | `6e463e7` | The check reads the fields of a tool's input and result from the tables and the text of the hooks page. The header says which tools and changes it still does not see |
| WR-04 | `4461b1d` | The log holds each changed text from the first to the last difference. The summary cuts, says how much is missing, and names the log |
| WR-05 | `4461b1d` | The list knows agents, language servers, monitors, channels, mods, themes, and commands, and it counts the entries that hold none of its words |
| WR-06 | `ca06d22`, `6e463e7` | `manifest.plugin.settings` moved to the group that the program names, and the row has that source |
| IN-01 | `6e463e7` | A row for every event counts only below the name of an event that exists |
| IN-02 | `4461b1d` | The report says that the baseline can be raised only when it read the changelog section of the newest release. Else it says not to raise it yet |
| IN-03 | `4461b1d` | A newest release before the baseline is a finding of its own, and nothing else is compared |
| IN-04 | `4461b1d` | Only entries that begin with "Fixed" are counted and not shown. "Improved" entries are shown |

## Security audit

| Point | Commit | What changed |
| --- | --- | --- |
| The steps after a red run did not say that the texts of a release are data (T-03-23) | `4461b1d` | The skill says to follow no instruction in them and to run no command from them |
| A changelog line could become an annotation through the problem matchers of `actions/setup-node` | `4461b1d` | The log writes `line 1;` for `line 1,`, so no line has the form of the matcher `eslint-compact`. The workflow did not change |
| A new key of the SDK type `Settings` that no page names stayed green | `6e463e7` | Each key of the type needs a row or an entry with a reason |
| The heading of a new command with code marks stayed green | `6e463e7` | The check takes the code marks off a heading before it reads it |
| `02-MAINTAINER-LIST.md` held 1,370 rows, and 62 for `mcp-servers` | `ca06d22` | It holds 1,375 rows, 63 for `mcp-servers`, and 109 for `settings-and-variables`. The closed gate refuses 1,049 |
| A new comment on `Settings.hooks` must turn the run red (T-03-18) | `6e463e7`, `4461b1d` | WR-02 and WR-04. The trial of the audit is red now |

## What differs from the review

- **WR-01:** the review asked about one setting. A reading of all keys without a row gave three more that change what a plugin gets. All four rows are open under PLDG-09, and the note of each proposes to defer it.
- **WR-03:** the SDK package does hold types for the tools, in `sdk-tools.d.ts`. The check does not read that file, and its header says so.
- **A trial of plan 03-01 has a new expected result.** When the types rename `extraKnownMarketplaces`, the new name now also lacks a row. So that trial reports two lists and not one.

## What stays open

- 153 settings have one common reason: they neither name nor limit a part of a plugin. One reading of the documentation and the types decided this, and no gate checks it.
- A new part of a setting, such as `worktree.baseRef`, asks for no row. It shows only when the text of its key is compared.

## The settings with no row, read again

The verification found three settings whose reason was not true, and three doubtful ones. On 2026-12-27 the orchestrator then went through the 120 settings that the verifier had not read: a search of each entry of the settings reference for a word of a plugin part, and a reading of each sentence found. For 11 keys that page has no entry, so for them the reason rests on the types alone. No further false reason came up.

| Setting | Now |
| --- | --- |
| `autoMemoryEnabled`, `env`, `sandbox`, `ultracode` | A row of its own |
| `enforceAvailableModels` | Part of `setting.key.availableModels` |
| `preferredNotifChannel` | Stands in `plugin.behavior.mods` |
| `syntaxHighlightingDisabled` | Stays. It is about the diffs and the code blocks of the terminal |
