---
phase: 06-documents
verified: 2026-12-28T15:02:00Z
status: passed
score: 17/17 must-haves verified
covered_files: [".agents/skills/claude-tui-alignment/references/pi-differences.md", ".planning/codebase/ARCHITECTURE.md", ".planning/codebase/INTEGRATIONS.md", ".planning/codebase/STACK.md", ".planning/codebase/STRUCTURE.md", ".planning/codebase/TESTING.md", ".planning/phases/06-documents/06-01-PLAN.md", ".planning/phases/06-documents/06-01-SUMMARY.md", ".planning/phases/06-documents/06-02-PLAN.md", ".planning/phases/06-documents/06-02-SUMMARY.md", "README.es.md", "README.md", "docs/agents-compatibility.md", "docs/competitive-analysis/README.md", "docs/competitive-analysis/anthara-pi-claude.md", "docs/competitive-analysis/pi-code-areas.md", "docs/competitive-analysis/pi-code.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/prd/parity-gaps-prd.md", "docs/prd/pi-claude-marketplace-prd.md", "docs/skills-commands-compatibility.md"]
covered_digest: "v4:sha256:98d814c9e43b2a726d9750fbbdef505bbccf2b4f8ed6124a329445061eb10b72"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 10
advisory:
  - finding: "Three lists still count `userConfig` as an unsupported component: docs/prd/pi-claude-marketplace-prd.md:92 (Non-goals V1), the same file at :1068 (Out of Scope V1), and .planning/PROJECT.md:2359 (Out of Scope)"
    category: other
    reason: "They contradict the glossary of the same PRD (:118) and domain/unsupported-components.ts, which has no such kind. The lists predate this phase, and the two PRD lists are V1 boundaries that also name hooks. No user page links to them for options, and no list says that values cannot be saved. Delete the word in the three places"
    evidence_status: "text search, and UNSUPPORTED_COMPONENT_KINDS in the code"
  - finding: "No person who speaks Spanish as a first language has read the new text of README.es.md"
    category: other
    reason: "This verifier compared it with the English text sentence by sentence and found no error of content"
    evidence_status: "none provided"
---

# Phase 6: Documents Verification Report

**Phase Goal:** A user can read how to set a plugin's options, where the values are stored, and where this extension differs from Claude Code.
**Verified:** 2026-12-28T15:02:00Z, at `0d97b0e4`
**Status:** passed, complete with 10 flagged prohibitions (unverified-prohibition, human review recommended)
**Re-verification:** No. Initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTDOC-01): the README, the environment variable, hooks, MCP, and skills documents, and the output catalog say how to set options, where the values stand, and each difference | VERIFIED | `README.md` and `README.es.md`, lines 344 to 386; `docs/env-vars.md`, "Plugin options" to "Differences from Claude Code". The hooks, MCP, agents, skills, output, and JSON pages link to both parts |
| 2 | SC2: no document, message, or help text promises a form | VERIFIED | Text search over the README files, `docs/`, and the strings of `extensions/`. The documents say that Claude Code opens a form and this extension does not. The usage text of `edge/router.ts` names `configure` only |
| 3 | SC3: BACKLOG USRCFG-01 is closed, and OPTFORM-01 holds the rest | VERIFIED | `.planning/BACKLOG.md`: the closed heading, and the open entries OPTFORM-01, SECRETSCMD-01, OPTENABLE-01, MCPOPTFALLBACK-01, and HOOKOPTFAIL-01, which the closed text names |
| 4 | One README section teaches `--config`, `configure`, the list, and `/reload` | VERIFIED | The walk below ran these commands in Pi |
| 5 | The README names the two files, says that the plugin's mark decides, and says that project and local values have no effect | VERIFIED | `fileOf` in `orchestrators/plugin/option-save.ts`; `persistence/saved-options.ts`; `features/plugin/configure.feature:204`, `features/plugin/secrets.feature:478` |
| 6 | The README warns against a commit, a share, and a sync of the secrets file, says that it is plain text that each program of the user can read, and links to the places where a typed secret can stay | VERIFIED | The warning in both README files |
| 7 | The README says that the user configs can hold a token, and that a token from before the mark stays until the next save | VERIFIED | The introduction, "Version control", and "Plugin options"; `features/plugin/secrets.feature:423` |
| 8 | Saved values belong to the plugin and the source of its marketplace, and an uninstall keeps them | VERIFIED | The walk; `features/plugin/uninstall.feature:446` to `:618`; `features/plugin/options.feature:1647`, `:1680` |
| 9 | `configure` with only the plugin lists the options, and a plugin installs without `--partial` while options are not set | VERIFIED | The walk; `docs/env-vars.md`, "When an option is not set"; `features/plugin/options.feature:80` |
| 10 | `/reload` stands after the save, and the two README files have the same structure, changed in the same commits | VERIFIED | Both have 754 lines, with headings, tables, and code blocks on the same lines. `d87687f6` and `b43dbb35` change both |
| 11 | `docs/env-vars.md` has one list of the differences, each with its reason, and the pages link to it | VERIFIED | 31 items, each with a reason. Items on the form, the settings file, `--settings`, the typed line end, the undeclared key, `/plugin manage`, and `/config` were compared with the two research pages |
| 12 | `docs/hooks-compatibility.md` says for each kind of server which calls a hook can miss | VERIFIED | "Calls that a hook can miss"; `isSkippedProxyCall`, `keepReached`, `unchecked-calls.ts`; `docs/tools.md` of pi-mcp-adapter 7.0.1 |
| 13 | `docs/mcp-compatibility.md` names the three causes of a second `/reload` and the message | VERIFIED | Line 758; `MCP server name taken.` in `shared/notification-mcp.ts` |
| 14 | USRCFG-01 is closed with a text on what works now, and OPTFORM-01, SECRETSCMD-01, HOOKDASHKEY-01, OPTENABLE-01, and MCPOPTFALLBACK-01 stay open | VERIFIED | `.planning/BACKLOG.md` |
| 15 | The closed text answers the three points of step 2, names what is out of scope, and corrects the old report | VERIFIED | The same entry. PC-16 in `docs/competitive-analysis/pi-code.md` keeps the values of Claude Code |
| 16 | The two product documents, the four comparison pages, and the alignment reference say that values can be saved, and none says that only defaults work | VERIFIED | The glossary of the product PRD (:118), decision 30 and CORE-03 of the parity PRD, areas 1 and 11 of `pi-code-areas.md`. Two old lists of the product PRD contradict its glossary: see the advisory |
| 17 | The codebase maps name what the code has | VERIFIED | `createCallRuns`, `takeConfigPairs`, `planConvergenceCascade`, `createRemovalOpsFake`, and `mcp-approval-conformance.test.ts` exist |

**Score:** 17/17 truths verified (0 present, behavior-unverified)

### Advisory

| # | Finding | Why it does not block |
| --- | --- | --- |
| 1 | `userConfig` stands in three lists of unsupported components: product PRD :92 and :1068, `PROJECT.md` :2359 | Older than the phase. The PRD lists are V1 boundaries that also name hooks. The pages of OPTDOC-01 are right. The fix is one word in each place |
| 2 | No native reader of the Spanish text | No error of content found |

### Required Artifacts and Key Links

`verify.artifacts`: 9 of 9 (06-01) and 13 of 13 (06-02). `verify.key-links`: 5 of 5 and 2 of 2.

### Behavioral Spot-Checks: the README as a new user

A scratch feature outside the repository ran the commands of the README with its own names, `my-plugin@my-marketplace`, `mode=fast`, and `limit=5`, in Pi under the adapter profile. The final run passed 3 scenarios and 38 steps. Earlier runs failed only on fields that the scratch file had left out or ordered wrongly.

| Step | Result | Status |
| --- | --- | --- |
| `info` before the install | `options: mode (required, not set), limit (optional, not set), token (required, sensitive, not set)` | PASS |
| `install ... --config mode=fast --config limit=5` | `Configuration saved.` and `1 userConfig option not yet set (1 required)`; both values in the user's `claude-plugins.json` | PASS |
| `configure` with only the plugin | the list, with `sensitive` on the token | PASS |
| `configure ... mode=fast limit=5`, then a secret | the secret only in `claude-plugins.secrets.json`, mode 0600 | PASS |
| `uninstall`, then `install` again | both files keep the values, and the list shows each option as `set` | PASS |
| Values that an option takes | `savedOptionText` and `typedOptionValue` give what "The values that an option takes" and "When an option is not set" say, for an empty text, a line end, and `0x10` too | PASS |

The README also names `info ... --fetch` for a plugin that is not downloaded. `withDeclaredOptions` in `orchestrators/plugin/info.ts` adds the options to each row whose files were read. No scenario shows options together with `--fetch`.

### Plan Commands

All 28 `<automated>` commands of the two plans ended with exit code 0, the architecture tests among them (1163 passed). No later correction of the wording breaks one. The complete check of `b43dbb35` was not repeated.

### Probe Execution

Not applicable. The phase declares no probe.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
| --- | --- | --- | --- |
| OPTDOC-01 | 06-01, 06-02 | SATISFIED | Truths 1 to 13. `REQUIREMENTS.md` still shows it as pending, which the close of the phase changes |

No other requirement is mapped to Phase 6.

### Anti-Patterns Found

None. The added lines hold no `TBD`, `FIXME`, `XXX`, or `TODO`, and no example looks like a real token.

### Prohibitions

All are judgment tier. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**. They do not hold the phase open, as in Phase 4.

| Plan | Prohibition (short) | Verdict | Basis |
| --- | --- | --- | --- |
| 06-01 | No document leads a user to share the secrets file or to write a secret elsewhere | held | README warning; "Do not write a secret into `claude-plugins.json`" in `env-vars.md` |
| 06-01 | Neither README says that the secrets file is for the user account only | held | "Any program that runs as you can read it" |
| 06-01 | No advice to type a secret without the link to where it can stay | held | README warning; "Secrets" in `env-vars.md` |
| 06-01 | No example looks like a real token | held | pattern search |
| 06-01 | No promise of a form or a later release | held | truth 2 |
| 06-01 | No claim that a hook sees every call | held | the sentences on full names have their exception and a link |
| 06-01 | Nothing unmeasured is shown as Claude Code's behavior | held for the items compared | unmeasured items carry a label |
| 06-02 | The closed entry loses no open work | held | truths 3 and 15 |
| 06-02 | No record names a wrong place for a secret | held | the closed text corrects the old report |
| 06-02 | No record says when a form comes | held | OPTFORM-01 names the work that takes it, and no date |

### Human Verification Required

None that must come before the close. The maintainer's review of row D-PO6-07 stays open, as for the other rows of this milestone.

### Gaps Summary

No gap blocks the goal.

---

_Verified: 2026-12-28T15:02:00Z_
_Verifier: Claude (gsd-verifier)_
