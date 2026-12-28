---
phase: 03-release-check
reviewed: 2026-12-26T23:36:45Z
depth: standard
files_reviewed: 21
files_reviewed_list:
  - .agents/skills/claude-code-compat-research/SKILL.md
  - .agents/skills/local-verification/SKILL.md
  - .agents/skills/local-verification/rules/commands.md
  - .github/workflows/canary-claude-code.yml
  - .github/workflows/ci.yml
  - .pre-commit-config.yaml
  - package.json
  - parity/commands.json
  - parity/hook-handlers.json
  - parity/manifest.json
  - parity/mcp-servers.json
  - parity/plugin-components.json
  - parity/settings-and-variables.json
  - scripts/check-claude-code-release.mjs
  - scripts/check-parity-ledger.mjs
  - scripts/claude-code-download.mjs
  - scripts/claude-code-families.mjs
  - scripts/claude-code-pages.mjs
  - scripts/claude-code-release.json
  - scripts/claude-code-report.mjs
  - scripts/claude-code-types.mjs
findings:
  critical: 0
  warning: 6
  info: 4
  total: 10
  necessity: 0
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-26T23:36:45Z
**Depth:** standard
**Files Reviewed:** 21
**Status:** issues_found

## Summary

The review covers the diff from `2ca4f3a` to `fde26a8`. The faults below were planted in scratch copies of the ledger and of the saved sources, and the real script ran on each copy. No suite ran, and no request went to the network.

The download and output side holds. No defect was found in these places, by reading the code and the recorded trials:

- the redirects, the https rule, and the host list
- the size limits, the checksum, and the tar reader
- the escape for the log and for the summary

With a summary file that cannot be written, the check still prints its first line, names the file, and exits with 1 (run here).

The weak side is what a green run and its texts say. Three kinds of real change stay green, and the header of the script names none of them (WR-01 to WR-03). Two texts of the report mislead the person who must act on them (WR-04, WR-05). One reason in the exception list is not true (WR-06).

The six new `shipped` and `shipped-with-limit` rows were compared with the text of their scenarios and with the CLI reference. Each scenario shows what its row says. The numbers in `AREAS` equal the number of rows in every area.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: A new setting for plugins stays green when Claude Code files it under one of 14 other topics

**File:** `scripts/claude-code-families.mjs:78-95`, `scripts/claude-code-families.mjs:260-264`, `scripts/check-claude-code-release.mjs:26-40`
**Issue:** Only the topics "Hooks and automation", "MCP", and "Plugins and skills" ask for a row. A new key in any other topic gives no finding, no note, and no count. A copy of the settings index with a new `pluginHookAllowlist` ("Which plugin hooks may run") under "Enterprise and managed settings" ended with 0 findings and exit 0. The same happened with a `pluginSkillMenu` under "Interface and terminal".

The other topics do hold such settings today. The ledger has rows for `disableSideloadFlags`, `outputStyle`, `statusLine`, `skillListingBudgetFraction`, and `skillListingMaxDescChars`, and all five stand in other topics.

One is missing now: `bashEditDiffEnabled` (topic "Interface and terminal"). Its section says that `PostToolUse` Bash hooks receive the list of changed files through it. This phase added the row of its variable, `hook.env.CLAUDE_CODE_BASH_EDIT_DIFF`, but the setting has no row.

The header lists what a pass does not prove, and it does not name this gap.
**Fix:** Add a row for `setting.key.bashEditDiffEnabled`. Then make a new key of the other topics visible. For example, report each key without a row whose key or description matches the plugin words of `claude-code-report.mjs`, with the ones that a person has judged under `namesWithNoRow`. At the least, add the gap to the header of the script.

### WR-02: A changed type or comment of `Settings.hooks` is never reported

**File:** `scripts/claude-code-families.mjs:416-427`, `scripts/claude-code-types.mjs:187`, `scripts/claude-code-release.json:20-24`
**Issue:** `changedTexts` keeps only names with `ids.has(id)`. `setting.key.hooks` has no row, because it stands under `namesWithNoRow` and `hook.behavior.hooks-of-user-settings` stands in for it. So its text is thrown away before the comparison, and the entry `"setting.key.hooks"` of `OWN_PARTS` has no effect.

In a newer release, a planted comment "Hooks of plugins are ignored from now on." gave 0 findings, exit 0, and the note "The baseline can be raised". A planted type `'off' | ...` gave the same. This is the key that holds every hook of Claude Code, and D-CPL3-05 asks for the comparison of each name that the ledger holds.
**Fix:** Also compare a name that another row stands in for:

```js
const covered = new Set([...ids, ...baseline.namesWithNoRow.flatMap((entry) => entry.ids)]);
// changedTexts(before, now, covered, lost)
```

### WR-03: A new or removed part of a known name stays green, and the header names only the invented row

**File:** `scripts/claude-code-families.mjs:290-297`, `scripts/check-claude-code-release.mjs:32-33`
**Issue:** The tables of the hooks page that list the fields of a tool's input and response are not read. The SDK types `tool_response` as `unknown`, so the comparison of the types cannot see a change there either. Two trials stayed at 0 findings and exit 0:

- a new field `renamedFiles` in the response table of Bash
- the word `bashEditDiff` taken out of the whole hooks page, while the ledger has the row `hook.input.PostToolUse.tool_response.bashEditDiff`

A hook of a plugin reads exactly these fields. The header says only "an invented part passes", which is a fault of the ledger. It does not say that a new or a removed part in the release is not seen.
**Fix:** Read the response tables below "Bash" and "Agent" as names of `hook.input.PostToolUse.tool_response`, and the input tables as names of `tool_input`, in one direction where the ledger has no such rows. If that is too much for this phase, add to the header: "A new or a removed field of a tool's input or response is not seen, because the SDK gives them no type."

### WR-04: The report cuts most changed texts, and the skill tells a person to "read both texts"

**File:** `scripts/claude-code-report.mjs:9`, `scripts/claude-code-report.mjs:39-49`, `.agents/skills/claude-code-compat-research/SKILL.md:114`
**Issue:** Each side of a change shows 300 characters from the first difference. A second difference after that is not shown, and nothing says that there is one. With the baseline 0.3.322, 20 of the 24 changed rows are cut. With 0.3.334, 11 of 12 are, and with 0.3.346, 1 of 3 is.

In a trial, `classifierContext` got one changed word at its start and the sentence "THE FIELD IS IGNORED FOR PLUGIN HOOKS FROM NOW ON" at its end. The report showed only the changed word, with "(cut)" on both sides. A person who follows the skill reads what is there, raises the baseline, and accepts the second change unseen. No later run shows it again. The skill does not say where the whole texts are.
**Fix:** Show each place where the two texts part, or show changed texts in full in the log and cut them only in the summary. If the cut stays, say in the skill how to read the rest, for example with `-- --save <folder>`, and print the number of characters that were left out.

### WR-05: The changelog part drops entries about agents, and then says that no entry names a part of a plugin

**File:** `scripts/claude-code-report.mjs:77-78`, `scripts/claude-code-report.mjs:110`
**Issue:** D-CPL3-03 and step 4 of task 2 in plan 03-01 name "an agent" among the words that bring an entry into the summary. `PLUGIN_WORDS` has only `sub-?agents?`, so "agent" and "agents" do not match. LSP servers and monitors, which are also component kinds of a plugin, have no word either.

In a trial, a new section held "Changed agents to ignore `permissionMode` in their file", "Changed agents defined in `.claude/agents` to run in the background", and "Removed the `monitors` key and LSP servers". The report was green and said "no entry names a part of a plugin". That is false, and the skill says that a changed behavior shows only in this list.

In the real changelog from 2.1.301 to 2.1.358, 42 entries that are no repairs hold the word "agent" and are dropped without a count. Many of them are noise, such as "Agent Platform" and "Agent SDK". Others are not, such as the entry of 2.1.349 about a repository's agent that is named like a built-in one.
**Fix:** Take `agents?` into the pattern and leave out the product names, and add the other component kinds:

```js
/\b(?:plugins?|marketplaces?|hooks?|skills?|(?<!user )agents?(?! (?:Platform|SDK|view))|sub-?agents?|MCP|LSP|monitors?|workflows?|output styles?|frontmatter)\b/i
```

Then count the entries that were left out, and word the last text as "no entry holds one of the words that the check looks for".

### WR-06: The reason "Only the changelog names it" is not true for `manifest.plugin.settings`

**File:** `scripts/claude-code-release.json:43-50`
**Issue:** The entry accepts a row for the field `settings` of `plugin.json`. The changelog does not name that field. Its one line is "Plugins can ship `settings.json` for default configuration", which names a file at the root of the plugin. `03-03-SUMMARY.md` quotes this same line and still marks the group as true. So nothing that the check reads names the field, and a person who checks the reason finds no evidence for the row.
**Fix:** Give the id a group of its own, with a reason such as "The changelog names only the file `settings.json` of a plugin, and no source names the field." Then check that the binary names the field, and add that source to the row or correct the sentence of the row.

## Info

### IN-01: A row of an event that does not exist passes when its field is a common one

**File:** `scripts/claude-code-families.mjs:286-288`
**Issue:** `isNamed` replaces the first word with `*` and does not look whether that word is an event. The invented rows `hook.input.Bogus.session_id` and `hook.output.Bogus.continue` both passed with exit 0. The report does not count them as parts. Two real rows need this rule, `hook.output.PostToolUse.continue` and `hook.output.PostToolUseFailure.continue`.
**Fix:** Take the `*` form only when the first word is a name of `hook.event`.

### IN-02: The note "The baseline can be raised" also stands beside "the changelog has no section yet"

**File:** `scripts/check-claude-code-release.mjs:200-217`, `scripts/claude-code-report.mjs:111-113`
**Issue:** When the changelog has no section for the newest release yet, or could not be read at all, a green run still says that the baseline can be raised. After that, the entries of this release are never shown, because the next run begins after the new baseline.
**Fix:** Leave out the note until the section is there, or add "after the changelog has its section".

### IN-03: A release that is older than the baseline gives no word about it

**File:** `scripts/check-claude-code-release.mjs:201-213`
**Issue:** With both dist-tags at 2.1.357 and the baseline at 2.1.358, the run was green with 0 findings and no note. Only the two versions in the first line show it. A release that was withdrawn, or a wrong baseline, is easy to miss.
**Fix:** Add a note such as "The newest release is older than the baseline".

### IN-04: Improvements are counted as "entries about repairs"

**File:** `scripts/claude-code-report.mjs:79`, `scripts/claude-code-report.mjs:109`
**Issue:** `REPAIR` also takes entries that begin with "Improved". From 2.1.347 to 2.1.358, 9 of the 126 entries behind "126 entries about repairs" are improvements. One of them says that Claude is told which skills a compaction cut short. The skill tells a person that changed behavior shows only in this list, and these entries are not in it.
**Fix:** List the entries that begin with "Improved", or word the count as "entries that begin with Fixed or Improved are not shown", with a link to the changelog.

---

_Reviewed: 2026-12-26T23:36:45Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
