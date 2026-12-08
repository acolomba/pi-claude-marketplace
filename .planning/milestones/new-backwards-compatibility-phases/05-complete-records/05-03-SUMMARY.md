---
phase: 05-complete-records
plan: 03
subsystem: agents
status: complete
tags: [agents, marker, legacy-removal, reset]
requires: []
provides:
  - "bridges/agents/marker.ts::isOwnedAgentFile, which accepts the current generatedBy marker only"
affects:
  - "install, update, enable, and unstage over an agent file that only a pre-0.10 release marked"
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/agents/marker.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/agent-marker.ts
    - test/bridges/agents/marker.test.ts
    - test/architecture/markers-snapshot.test.ts
    - test/bridges/agents/unstage.test.ts
    - test/bridges/agents/index.test.ts
    - features/agent/lifecycle.feature
    - docs/prd/pi-claude-marketplace-prd.md
  deleted: []
decisions:
  - "RMV-05: the agents bridge recognizes the current marker only; a file that carries only the pre-0.10 HTML comment is foreign content (AG-5), and only reset's isPreTenAgentFile claims it (RST-05)"
metrics:
  duration: "about 1 h"
  completed: 2026-12-06
estimate_ref:
  tokens: 75000
  tasks: 2
actuals:
  tokens: 6000
  tasks: 2
  commits: 2
plan_head_before: e52478ffe1944efb59a1c97896c1751d755c7ed8
plan_head_after: bd106142
---

# Phase 05 Plan 03: Retire the pre-0.10 agent marker from the agents bridge Summary

`isOwnedAgentFile` now accepts only the `generatedBy: pi-claude-marketplace` line. A file that carries only the HTML comment that releases before 0.10 wrote is foreign content to install, update, enable, and unstage. An update whose agent target holds such a file refuses with `Cannot replace agent target with non-previous content at pi-claude-marketplace-demo-reviewer.md`, keeps the record at 1.0.0, and leaves the file as it was. `reset` still claims those files through its own `isPreTenAgentFile` (RST-05), and that code is unchanged.

## Commits

| Commit | Message |
| --- | --- |
| 1ddc4f40 | feat(agents): stop treating pre-0.10 agent files as owned |
| bd106142 | docs(agents): describe reset as the only pre-0.10 marker reader |

## What changed

- `bridges/agents/marker.ts`: the private `GENERATED_AGENT_MARKER_LEGACY` constant and its doc are gone. `isOwnedAgentFile` refuses any text without `GENERATED_AGENT_MARKER`, with the same reason string (`target <path> is missing the generated marker`). The file header and the function doc now describe one marker and name reset's `isPreTenAgentFile` as the only reader of the old phrase. The T-03-25 paragraph is kept and reworded for one marker. `GENERATED_AGENT_MARKER`, `GENERATED_AGENT_PREFIX`, and the order of the basename and body checks are unchanged.
- `orchestrators/reset/legacy/agent-marker.ts`: comment only. Reset owns the only copy of the pre-0.10 phrase (RMV-05, RST-05). `git diff e52478ff -- <file>` changes comment lines only.
- `docs/prd/pi-claude-marketplace-prd.md`, AG-5 row: the sentence that said the old HTML-comment block is still accepted now says that a file with only that comment is foreign content, and only `reset` removes it (RST-05, RMV-05). mdformat re-padded the row.

## Failing without the change

`features/agent/lifecycle.feature`, "An update refuses to replace an agent file that only a release before 0.10 marked (AG-5)" (line 90), run under the adapter profile on the tree before the marker change (scenario added, `marker.ts` still at e52478ff): **failed** at `Then the result has these fields:`. The update succeeded: severity `info` instead of `error`, needs reload `true` instead of `false`, and no `summary` field. The update replaced the pre-0.10 file. After the change, the scenario passes under the adapter profile.

## Converted tests

- `marker.test.ts`: "accepts a file with only the legacy ownership marker" became "RMV-05 / AG-5: refuses a file that carries only the pre-0.10 marker". The arrange step is the same. The result is `{ ok: false, reason: "target <path> is missing the generated marker" }`, and the file is unchanged.
- `markers-snapshot.test.ts`: the recognition table became the plain test "AG-5 recognizes existing current provenance bytes without changing them". "AG-5 refuses a near-match basename despite a valid legacy marker" became "... despite a valid current marker", and its document is now the current provenance frontmatter. The near-match marker table became the plain test "AG-5 refuses a near-match current marker on a correctly named file". The file's lead comment now says "the current format" instead of "both supported formats".
- `unstage.test.ts`: the first case became "RMV-05 / AG-5: removes the plugin's current agents and keeps a pre-0.10 file as foreign content". `removedNames` holds the current agent only. `failed` holds the pre-0.10 row, then the foreign row, each with `target <path> is missing the generated marker`. The agents folder keeps the pre-0.10 file with its bytes. The index is `[otherEntry, legacyEntry, foreignEntry]`.

## Deleted tests

- `marker.test.ts` "rejects a one-byte variant of the legacy marker": it tested how exact a phrase must be, and the bridge no longer reads that phrase. The converted case covers the refusal.
- `marker.test.ts` table row "a truncated legacy marker" (test "rejects a truncated legacy marker without changing the file"): same reason.
- `markers-snapshot.test.ts` row "legacy body-comment" of "AG-5 recognizes existing ${format} bytes without changing them": the bridge no longer recognizes that format.
- `markers-snapshot.test.ts` row "legacy" of "AG-5 refuses a near-match ${format} marker on a correctly named file": the phrase is no longer read, so a near-match of it has nothing to test.
- `index.test.ts`: the `@ts-expect-error` line and the statement under it that named `AgentsBarrel.GENERATED_AGENT_MARKER_LEGACY`. The constant no longer exists anywhere.

## Orphans

None. `npm run fallow` (dead-code, both runs) passed after the deletion in Task 1's verify and in the final `npm run check`.

## Stragglers

None.

## Deviations from Plan

### Auto-fixed Issues

None.

### Observed differences from the plan

**1. The new scenario does not run under the builtin profile.** The plan's verify ran `--profile builtin features/agent/lifecycle.feature`, and its done criterion says the scenario "passes under both profiles". The builtin profile in `cucumber.json` selects only `(@mcp or @builtin-only) and not @adapter-only`, so in this file it runs only the one `@mcp` scenario (1 scenario, 19 steps, passed). The new scenario has no MCP step, so the cucumber rules say it must carry no implementation tag. It runs under the adapter profile only, as do the other five non-MCP scenarios of the file. I did not add a tag to force it into builtin.

### Judgement calls

- Commit type: Task 1 is `feat(agents)`, because it changes what users see (an update over a pre-0.10 file now refuses). This matches the milestone's `feat(reconcile): stop moving MCP entries ...`. Task 2 is `docs(agents)`, because it changes only comments, one compile-time test line, and requirement text.
- The scenario's doc string puts a blank line after the front matter and another after the comment, as the plan lists. The update-dependencies columns and the row match the plan word for word.
- The PRD sentence keeps the old phrase in backticks, so readers can still see which comment is meant.
- The snapshot file's lead comment ("both supported formats") was reworded, because it was no longer true. The plan did not name it, but it is in a file the plan owns.
- Commit messages are in the scratchpad, not the worktree git dir. The worktree sandbox refused writes to the shared `.git/worktrees/<name>/` path. For the same reason, the plan ledger file was not written, and the base comes from the dispatch (e52478ff).

## Baselines

Re-checked at e52478ff before any edit. All acceptance baselines match the plan's 2c2ef40c values: `GENERATED_AGENT_MARKER_LEGACY` in marker.ts 3, the old phrase 1, "Two marker formats" 1, `^  Scenario` 6, repo-wide `GENERATED_AGENT_MARKER_LEGACY` 4, "removed later" 1, "is still accepted on old files" 1. `git diff 2c2ef40c e52478ff` touches none of the plan's files. After the plan, they are 0, 0, 0, 7, 0, 0, 0.

## Verification

- Task 1 verify (typecheck, the 7 named unit files 99/99, direct coverage of `marker.ts` and `unstage.ts`, lint, fallow, check:features, the adapter cucumber run of `lifecycle.feature`, `reset-earlier-releases.feature`, and `reset-upgrade.feature` 15/15 scenarios, and the builtin run of `lifecycle.feature` 1/1) exited 0. The reset scenarios pass unchanged.
- Task 2: `index.test.ts` and `reset/legacy/agent-marker.test.ts` 20/20. Both commit hooks ran `npm run check:commit` and it passed.
- `npm run check` on the tree with both commits (bd106142) exited 0. It ran static, unpaired, and integration, then cucumber: adapter 2569 scenarios and builtin 249, all passed. Direct coverage merged 403 records. No fix commit was needed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/bridges/agents/marker.ts, features/agent/lifecycle.feature
- FOUND: 1ddc4f40, bd106142
