---
phase: 03-release-check
verified: 2026-12-27T00:10:20Z
status: gaps_found
score: 10/12 must-haves verified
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
  - "docs/parity/README.md"
  - "docs/parity/commands.md"
  - "docs/parity/hook-handlers.md"
  - "docs/parity/manifest.md"
  - "docs/parity/mcp-servers.md"
  - "docs/parity/plugin-components.md"
  - "docs/parity/settings-and-variables.md"
  - "package.json"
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
covered_digest: "v4:sha256:e109a9fccc88b7ec8bc5e7c6cbe98bd317a8ac044e9912c672527fa0cbc9e9ee"
gaps:
  - truth: "Each capability that the first run finds and the ledger lacked has a row with a state before Phase 4 starts (roadmap criterion 4)"
    status: failed
    reason: "At least three settings that the first full run finds limit a part of a plugin, have no row, and stand in the group of 153 ids whose reason says that they neither name nor limit a part of a plugin. The run is green with them."
    artifacts:
      - path: "scripts/claude-code-release.json"
        issue: "setting.key.autoMemoryEnabled: the sub-agents page, which the check reads, says that with this setting off the `memory` field of a subagent has no effect. The ledger ships that field (frontmatter.agent.memory, shipped-with-limit), and its limit names only CLAUDE_CODE_DISABLE_AUTO_MEMORY."
      - path: "scripts/claude-code-release.json"
        issue: "setting.key.enforceAvailableModels: the model-config page says to set it to stop a skill or command from running on a Default model that the allowlist excludes. setting.key.availableModels got a row for this kind of effect."
      - path: "scripts/claude-code-release.json"
        issue: "setting.key.sandbox: the hooks page says that with the Bash sandbox on, the host of an HTTP hook must be in sandbox.network.allowedDomains. So the sandbox limits a part of a plugin. The likely answer of the maintainer is 'not applicable', but the reason is not true as written."
    missing:
      - "Take autoMemoryEnabled, enforceAvailableModels, and sandbox out of the group of 153"
      - "Give each a row (open, PLDG-09, with a proposal), or name the row that covers it in namesWithNoRow with standsIn and make that row's text say it"
      - "Add autoMemoryEnabled to the limit 'Nothing turns the notes off' of frontmatter.agent.memory"
      - "Run parity:render, raise the AREAS number of each area that gains a row, and update 02-MAINTAINER-LIST.md"
      - "Read the rest of the group again for the same pattern (a setting whose effect on a plugin part is described on another page than settings-reference)"
  - truth: "Each name with no row that the check accepts stands in scripts/claude-code-release.json with a true reason (plan 03-03, prohibition: no green run through an exception whose reason is not true)"
    status: failed
    reason: "Same root cause as the gap above: the common reason is false for at least three of its 153 ids."
    artifacts:
      - path: "scripts/claude-code-release.json"
        issue: "The group with the reason 'Read in the documentation or the types: the setting neither names nor limits a part of a plugin.'"
    missing:
      - "The same work as for the gap above"
---

# Phase 3: Release Check Verification Report

**Phase Goal:** A maintainer learns from a red run that a new Claude Code release has a plugin capability that the ledger does not hold.
**Verified:** 2026-12-27T00:10:20Z at commit `5190691`
**Status:** gaps_found
**Re-verification:** No, initial verification

The mechanism works. It turned red on each fault that I planted in a compared family, and it told a lost source apart from a missing row. The gap is in the data: the accepted list holds at least three settings that limit a part of a plugin, so the run is green about them.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A maintainer starts the check by hand, it also runs on a schedule, and it is green with the release that the ledger was checked against (criterion 1) | VERIFIED | `npm run check:claude-code-release` exits 0 (Claude Code 2.1.358, SDK 0.3.358). The same is true in a fresh clone after `npm ci --ignore-scripts`. The workflow has `cron: "29 5 * * 3"` and `workflow_dispatch`. It has not run on GitHub yet |
| 2 | A missing or an additional capability is red and named (criterion 2) | VERIFIED | `hook.event.PreCompact` taken out of a ledger copy: exit 1, named in the log and in the summary file. Invented rows: named under "The release lacks a name for the row". New settings, fields, tools: named. Limits are listed below |
| 3 | An extraction that returns nothing or loses its place is red, in other words than a missing row (criterion 3) | VERIFIED | Emptied page, prose-only page, renamed heading, renamed column, row with no code form, unknown topic, missing page, empty types file, renamed `HOOK_EVENTS`, renamed `Settings`: each prints "The check could not read" and the families not compared. None prints a missing-row title |
| 4 | Each capability that the first run finds and the ledger lacked has a row with a state (criterion 4) | FAILED | See the gaps and the settings sample. The 38 new rows are there (32 open, 3 shipped-with-limit, 3 shipped) |
| 5 | A changed type or comment of a covered name is red with both texts, and a newer release with no difference is green | VERIFIED | Synthetic releases 2.1.359 built from the baseline archive: a changed type of `permission_mode` and a changed comment of `enabledPlugins` are red with "was" and "is". The unchanged one is green and says that the baseline can be raised |
| 6 | An SDK older than the newest Claude Code is red with its own message | VERIFIED | "Run the check again later" |
| 7 | Requests go only to three hosts, carry only an address, and nothing of a package runs | VERIFIED | The one call is `fetch(url, { redirect: "manual", signal })` after a host check. The six scripts have no `child_process`, `eval`, or dynamic import. Two archive files are read in memory |
| 8 | No text of a download reaches the log as a command or the summary as HTML or Markdown | VERIFIED | A field name with `::error::` and `<b>` on a page gave no log line that begins with `::`. The summary escapes with character references |
| 9 | The workflow runs weekly, by hand, and for a change of the check, with `contents: read`, and is no part of `check`, `ci.yml`, or `publish.yml` | VERIFIED | Read the workflow and searched `package.json` and `.github/`. `npm run lint:workflows` exits 0 |
| 10 | The new rows have states, no state that only the maintainer sets, and the gate counts them | VERIFIED | Comparison with `2ca4f3a`: 38 added, one older row changed (`manifest.plugin.settings`, review WR-06). `check:parity` exits 0, and `AREAS` equals the row count of the six areas |
| 11 | Each accepted difference has a true reason, and a stale entry is a finding | FAILED | Stale entries are findings (a row added for `cli.plugin.marketplace` gave "has a row now"). The reason of the group of 153 is false for at least three ids |
| 12 | Each report counts the rows that nothing compares, the header states the limits, and the skill says what to do with each finding | VERIFIED | The report counts 439 of 1,375. The skill section "When the release check is red" names each of the seven titles |

**Score:** 10/12 truths verified (0 present, behavior-unverified)

### Settings Sample

I read 33 of the 153 ids in the settings reference, and where needed on the sub-agents, hooks, model-config, and sandbox pages.

**The reason is false (3):**

| Setting | What the documentation says |
| --- | --- |
| `autoMemoryEnabled` | sub-agents page: "if you turn auto memory off, with the `autoMemoryEnabled` setting or `CLAUDE_CODE_DISABLE_AUTO_MEMORY`, the `memory` field has no effect and the subagent launches without the memory instructions or the memory tool access". A plugin agent can have `memory` (only `hooks`, `mcpServers`, and `permissionMode` are ignored) |
| `enforceAvailableModels` | model-config page, "Skill and command models": "To stop a skill or command from running on a Default model that your list excludes, also set `enforceAvailableModels`" |
| `sandbox` | hooks page, the `url` field of an HTTP hook: "If the Bash sandbox is on, add the URL's host to `sandbox.network.allowedDomains`". Command hooks, MCP servers, LSP servers, monitors, and mods run outside the sandbox |

**Doubtful, the maintainer may want to decide (4):**

| Setting | Why |
| --- | --- |
| `preferredNotifChannel` | Its own entry names a part of a plugin: "A mod's notifications use the same setting" |
| `ultracode` | It makes Claude plan workflows. `workflowKeywordTriggerEnabled` and `workflowSizeGuideline`, of the same kind, have rows (proposed "not applicable") |
| `env` | It sets the variables that hooks and MCP servers get. It names and limits no part, so the reason is true in a narrow sense |
| `syntaxHighlightingDisabled` | The ledger has `manifest.plugin.syntaxHighlighting`. No page says whether the setting turns off the grammar of a plugin |

**The reason is true (26):** `modelOverrides`, `fallbackModel`, `processWrapper`, `defaultShell` (it chooses the shell of `!` lines in the input box only), `teammateDefaultModel` (removed in 2.1.234), `allowNestedModelAccessUnderForceLogin`, `customHeadersHelper`, `autoMemoryDirectory`, `includeGitInstructions`, `fileSuggestion`, `managedSourcesBehavior`, `model`, `effortLevel`, `disableAutoMode`, `autoMode`, `respondToBashCommands`, `respectGitignore`, `teammateMode`, `skipWebFetchPreflight`, `bashOutputMaxChars`, `disableWindowsBashCommandSplit`, `claudeMdExcludes`, `promptCacheTtl`, `disableAgentView`, `disableDesktopLocalSessions`, `alwaysThinkingEnabled`.

The other 120 ids I did not read one by one. A search of `llms-full.txt` for sentences that hold one of most keys and a plugin word showed no further limit, but it cannot prove one is absent. It skipped common words such as `model`, `env`, and `sandbox`, and it did not find the `sandbox` case.

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `scripts/check-claude-code-release.mjs` | The entry script | VERIFIED | `verify.artifacts`: all artifacts of the three plans pass (8, 7, 5) |
| `scripts/claude-code-{download,types,pages,families,report}.mjs` | Readers, comparison, report | VERIFIED | Imported by the entry script and run by the trials. ESLint and Prettier are clean |
| `scripts/claude-code-release.json` | Baseline and exceptions | STUB-FREE, content wrong in part | See the gaps |
| `.github/workflows/canary-claude-code.yml` | The canary | VERIFIED | Present and wired to the npm script |
| `parity/*.json`, `docs/parity/*.md` | The new rows and pages | VERIFIED | `check:parity` exits 0 |

### Key Link Verification

| From | To | Status | Details |
| --- | --- | --- | --- |
| `package.json` | the entry script | WIRED | script `check:claude-code-release` |
| the workflow | the npm script | WIRED | its last step |
| the entry script | download, families, pages, report, types, `parity-ledger.mjs` | WIRED | imports, used in `main` |
| `check-parity-ledger.mjs` | `settings-and-variables.json` | WIRED | the plan's pattern wants 105 and the number is 109, because the review added four rows. The link holds |

Data-flow trace: not applicable, nothing renders data. Probe execution: the phase declares no probe.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Green on the newest release | `npm run check:claude-code-release` | exit 0 | PASS |
| Parity gate | `npm run check:parity` | exit 0 | PASS |
| Fresh clone, as the workflow does it | `npm ci --ignore-scripts`, then the npm script with `GITHUB_STEP_SUMMARY` | exit 0, summary written | PASS |
| 26 runs with sources and ledger copies | `--root` and `--sources` | 23 planted faults red, 2 controls green, 1 known limit green | PASS |

No behavioral suite was started, as the task asked. No fault was planted in the repository.

### Limits That the Run Keeps

These are decided in `03-CONTEXT.md` or written in the header of the script, so I count none as a gap. The maintainer was not asked.

- A new variable never turns the run red (`env.var`, `hook.env` are compared in one direction). My trial with a new hook variable on the env-vars page was green.
- A removed tool is not seen.
- 439 rows are compared with nothing, and 45 more only as a part of a name.
- A name with no row and no `standsIn` gets no comparison of its text. So a changed meaning of one of the 153 settings is never shown.
- A new field of a tool that the hooks page holds in prose only is not seen.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| PLDG-04 | 03-01, 03-02, 03-03 | A scheduled check turns red on a capability that the ledger does not hold or that the release lost, and fails on an empty extraction | BLOCKED (partly met) | The check does this for names that it compares. It is green about the three settings of the gaps, which the ledger does not hold |

No requirement of Phase 3 is without a plan.

### Judgment Prohibitions

These verdicts are mine and not authoritative. Each is flagged `unverified-prohibition -- human review recommended`.

| Plan | Prohibition | Verdict | Evidence |
| --- | --- | --- | --- |
| 03-01 | No green run when a source could not be read, and no lost source worded as a missing row | Held | My trials of criterion 3. A lost changelog is a note by design |
| 03-01 | Nothing of a downloaded package runs | Held | Code read and search |
| 03-01 | No request names this project or a person | Held | The one `fetch` call passes no header |
| 03-02 | No row is shipped unless a cited scenario fails without the capability | Not checked | I started no suite. 03-02-SUMMARY.md says that the default scope of `prune` was read and not broken |
| 03-02 | No state that only the maintainer sets | Held | 38 new rows: open or shipped, with or without a limit |
| 03-03 | No green run through a lower floor, a left-out family, or an exception whose reason is not true | Violated | The gaps above |
| 03-03 | No green run presented as a comparison of rows that it did not compare | Held | The report counts 439 rows and the parts |

### Anti-Patterns Found

None. No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in the new scripts, the data file, or the workflow.

### To Look At on the Pull Request

No criterion rests only on these, so none is a human check that stops the phase.

- The run of "Canary (Claude Code release)" for the pull request.
- After the merge, one start by hand from the default branch. GitHub reads `schedule` and `workflow_dispatch` from there only.
- trufflehog was skipped in the commits of this session, and the `pre-commit` job of `lint.yml` runs it.

### Gaps Summary

One root cause, two failed truths. The reading that put 153 settings under one reason used mostly the settings reference. Effects on plugin parts that other pages describe were missed for at least `autoMemoryEnabled`, `enforceAvailableModels`, and `sandbox`. The fix changes data only: rows or covering rows for these settings, and a second reading of the group. No change of the scripts is needed.

---

_Verified: 2026-12-27T00:10:20Z_
_Verifier: Claude (gsd-verifier)_
