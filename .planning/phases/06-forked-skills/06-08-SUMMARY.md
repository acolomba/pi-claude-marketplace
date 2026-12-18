---
phase: 06-forked-skills
plan: 08
subsystem: fork
status: complete
tags: [fork, skills, commands, install, pi-subagents, FMRUN-04, D-RG6-07, GEN-01, HMAT-01]
requires: [06-07]
provides:
  - install no longer names context, agent, or background as dropped fields; model, hooks, and paths stay
  - the install line "[<source>] unknown context value <value> -- the body runs in the main session" for a set context other than fork
  - needsPiSubagents(agentCount, entries, forkCount) with the fork count as a required third input at all eleven call sites
  - the optional record field forkCount (integer, minimum 1) with no schemaVersion change
  - the skills and commands bridges count the staged files whose frontmatter forks (StageSkillsCommitResult.forkCount, StageCommandsCommitResult.forkCount, StagedCommandText.forks)
  - install, enable, update, reinstall, list, and info rows carry {requires pi-subagents} for a plugin that forks
affects: [06-09]
tech-stack:
  added: []
  patterns:
    - a fork count rides beside a row's MCP dependency (CompanionNeeds in info.ts), never in the wire row's components
    - the fork count is read from the staged frontmatter, so a degraded or unparseable source counts none
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - extensions/pi-claude-marketplace/bridges/skills/types.ts
    - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
    - extensions/pi-claude-marketplace/bridges/commands/stage.ts
    - extensions/pi-claude-marketplace/bridges/commands/types.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - features/skill/fork.feature
    - features/skill/frontmatter.feature
    - features/slash-command/frontmatter.feature
    - test/architecture/compat-01-no-expansion.test.ts
    - the paired tests of every source file above
decisions:
  - "Install stops naming context, agent, and background as dropped fields; a set context other than exactly fork gets its own install line, and a plugin whose staged skill or command forks needs pi-subagents (D-RG6-07)."
  - "The record keeps the fork count in the optional field forkCount, left out at zero, with no schemaVersion change; an older record shows no fork marker until reinstall or update (GEN-01)."
requirements-completed: [FMRUN-04]
metrics:
  duration: 40m (from the plan's base commit at 12:05 to the last task commit at 12:45, local time)
  completed: 2026-12-18
actuals:
  tokens: 25500
  tasks: 2
  commits: 2
plan_head_before: 677715830c6967adf386ae053df7d997f3077e2a
plan_head_after: b714759de034f06b1e8664ebbdd8b61515aceaac
---

# Phase 06 Plan 08: Fork fields at install and the pi-subagents need of a forking plugin Summary

Install no longer names `context`, `agent`, or `background` as dropped fields. A set `context` other than `fork` gets its own install line. A plugin whose staged skill or command forks now carries `{requires pi-subagents}` on its install, enable, update, reinstall, list, and info rows when pi-subagents is missing (D-RG6-07). The record keeps the count in the new optional field `forkCount`, with no generation change (GEN-01).

## Commits

| Task | Commit   | Title                                                          |
| ---- | -------- | -------------------------------------------------------------- |
| 1    | ae995ae9 | feat(skills): stop naming fork fields as dropped at install    |
| 2    | b714759d | feat(skills): mark a plugin that forks as needing pi-subagents |

## What changed

- `domain/invocation-frontmatter.ts`: the unhonored fields are `model`, `hooks`, and `paths`. `shownEffort` became `shownValue`, shared by the effort line and the new context line. The private `setValue` treats an own `null` or blank string as unset.
- `domain/components/hooks/pi-subagents-need.ts`: `needsPiSubagents(agentCount, entries, forkCount)`; a fork count above zero needs pi-subagents.
- `persistence/state-io.ts`: `forkCount: Type.Optional(Type.Integer({ minimum: 1 }))` on the plugin record. `STATE_SCHEMA_VERSION` stays 4.
- Skills bridge: the PARSE-02 backstop parse of each staged `SKILL.md` also reads `forkFrontmatterOf`; the commit result carries `forkCount` only when it is above zero.
- Commands bridge: `StagedCommandText.forks?: true` when the rebuilt frontmatter forks; the commit result carries `forkCount` only when it is above zero.
- `install-outcome.ts`: the ledger context sums the two counts; `InstallLedgerSummary.forkCount` is required; the state phase writes `forkCount` only when above zero.
- `update-swap.ts`: a swap writes the new count, or deletes the field when the new staging forks nothing. When the skills or the commands phase failed, the record keeps its earlier count.
- `info.ts`: the catalog arm reads each listed `SKILL.md` and each top-level command file once to count forks; a read or parse failure counts none. The record arm reads `record.forkCount ?? 0`. The count rides in `CompanionNeeds` beside `mcpDependency`, so the wire row and the schema do not change (`npm run schema:generate` left `schema/` unchanged).
- The other call sites (`enable-disable.ts` x2, `install-cascade.ts`, `install-flow-ledger.ts`, `install-flow-results.ts` x3, `list-installed-row.ts`) pass the summary's or the record's count.

## Red records

All observed by this executor on 2026-12-18, Node v26.15.1.

- **Task 1, unit:** 14 cases of `test/domain/invocation-frontmatter.test.ts` and the pinned bridge cases failed before the source change (for example, the dropped-fields line still listed `agent` and `context`).
- **Task 1, scenarios:** all three failed at `Then the command reports these results:`. The new "Installing a plugin whose skill sets a context other than fork names the value" got `[inline] dropped fields: context`. The two "every field pi cannot honor" scenarios got `[audit] dropped fields: paths, hooks, background, context, agent, model`.
- **Task 2, scenarios:** "Installing a plugin whose skill forks without pi-subagents names the missing companion" failed at `Then the result has these fields:` (severity was info). "The list row of a plugin whose skill forks names the missing companion" failed at `Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned` (the install did not warn). The two frontmatter scenarios, updated to expect the warning and the marker, failed at `Then the command reports these results:`.

## Verification

- Task 1 `<verify>`: 161 unit cases passed, direct coverage passed, both greps, `npm run check:features`, the anchored scenario ("1 scenario (1 passed)"), and the 33 frontmatter scenarios.
- Task 2 `<verify>`: 1,883 unit cases across the 16 test files passed; direct coverage passed for all 13 source-test pairs; `npx tsc --noEmit` clean; ESLint on the changed files clean; `npm run fallow` exit 0; Prettier clean; `npm run check:features` exit 0; both anchored scenarios printed "1 scenario (1 passed)"; the six features (`skill/fork`, `slash-command/fork`, `skill/frontmatter`, `slash-command/frontmatter`, `agent/companion-missing`, `agent/listing`) ran 76 scenarios, all passed.
- The commit hook (`npm run check:commit`) passed on both task commits. The full `npm run check` has not run; the orchestrator runs it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The record key pin of an architecture test**
- **Issue:** `test/architecture/compat-01-no-expansion.test.ts` pins the keys of `PluginInstallRecord`, so the type check failed once `forkCount` joined the record. The plan does not list the file.
- **Fix:** added `"forkCount"` to the pin, with a D-RG6-07 note.
- **Commit:** b714759d

**2. [Rule 3 - Blocking] Test fixtures of the required summary field**
- **Issue:** `InstallLedgerSummary.forkCount` is required, so the summary fixtures in `install-cascade.test.ts`, `install-flow-results.test.ts`, and `install-outcome.test.ts` (and one expected summary there) failed the type check or the deep equal.
- **Fix:** each fixture sets `forkCount: 0`, or takes it as an option.
- **Commit:** b714759d

**3. [Code shape] Bridge pins kept their cases by changing the input**
- **Issue:** several bridge pins used `agent:` as their example of a dropped field. Once `agent` was honored, removing only the line would have left those cases testing nothing.
- **Fix:** the cases use `paths:` or `model:` instead, and each still pins a dropped-fields line. In `test/bridges/commands/stage.test.ts` the `[deploy] dropped fields: agent` line was removed with the input kept.
- **Commit:** ae995ae9

**4. [Rule 1 - Lint] `found.reverse()` in info.ts**
- **Issue:** `sonarjs/no-misleading-array-reverse` flagged `new Map(found.reverse())`, and the new import was out of order.
- **Fix:** the reverse is its own statement; ESLint fixed the import order.
- **Commit:** b714759d

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **A failed skills or commands phase in an update keeps the earlier fork count,** as the other per-bridge fields of a failed slot keep their earlier values.
- **Info's catalog arm counts only the top-level command files and treats a read or parse error as no fork.** A nested command that forks shows no marker in info until installed.
- **`StagedCommandText.forks` is `true` or absent,** not a boolean, so existing deep-equal pins of staged commands stay unchanged.
- **A value such as `" fork "` with spaces gets the unknown-context line,** because only the exact string `fork` forks.
- **An older record with no `forkCount` shows no marker** until reinstall or update, as the plan says (GEN-01).

## For 06-09

- `needsPiSubagents` now has eleven call sites, each passing a fork count.
- The compatibility and parity rows can cite D-RG6-07: install no longer lists `context`, `agent`, or `background` as dropped, and a forking plugin needs pi-subagents.
- The record field `forkCount` is new; `docs/` was not changed by this plan.

## Self-Check: PASSED
