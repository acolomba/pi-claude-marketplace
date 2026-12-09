---
phase: 05-complete-records
plan: 02
subsystem: skill-aliases
status: complete
tags: [skills, aliases, legacy-removal, RMV-04]
requires: []
provides:
  - "SKILL_KIND.names reads the stored record only: no record, no name"
  - "features/lib/skill-files.ts::removeStoredSkillNames and isStoredNamesLine, a hand edit of a staged SKILL.md"
  - "the Given \"the staged skill {string} of the {word} scope holds no stored names\""
affects:
  - "the typed-name alias handler and the typed-line resolver (D-PG6-19 skills table)"
tech-stack:
  added: []
  patterns:
    - "a cucumber Given that hand-edits a staged file through a temporary file and a rename"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
    - test/orchestrators/skill-alias-state.test.ts
    - features/skill/aliases.feature
    - features/step_definitions/skill/aliases.steps.ts
    - features/lib/skill-files.ts
  deleted: []
decisions:
  - "RMV-04 / D-CF2-02: a staged skill with no stored names claims no name; the D-CF2-02 residual alias cut from the generated name is gone"
  - "The new lib helper refuses a staged file with zero or more than one top-level stored-names line, so a broken precondition fails in the Given"
metrics:
  duration: "about 1 h"
  completed: 2026-12-06
estimate_ref:
  tokens: 70000
actuals:
  tokens: 18479
  tasks: 2
  commits: 1
plan_head_before: e52478ffe1944efb59a1c97896c1751d755c7ed8
plan_head_after: 37a67f51
---

# Phase 5 Plan 02: Retire the pre-record skill alias Summary

A staged skill whose `SKILL.md` frontmatter holds no stored names now gets no alias: `SKILL_KIND.names` returns `[]` when `readSkillRecord` finds no record and `installedForms(...)` otherwise, and `legacyAliases`, `skillSuffix`, and the `generatedSkillName` import are gone (RMV-04, D-CF2-02 residual retired).

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | A staged skill with no stored names gets no alias | 37a67f51 | `orchestrators/skill-alias-state.ts`, its unit test, `features/skill/aliases.feature`, `features/step_definitions/skill/aliases.steps.ts`, `features/lib/skill-files.ts` |
| 2 | The full gate on the combined tree | none (verification only) | none |

## What changed

- `orchestrators/skill-alias-state.ts`: `SKILL_KIND.names` reads only the stored record. The `skillClaudeNames` doc now says the Claude-form name is the stored identity `<plugin>:<directory>` and a skill with no record has none.
- Unit tests: "DC-25: a skill staged without a record keeps the alias its plugin prefix was cut from" became "RMV-04 / D-CF2-02: a skill staged without a record has no alias" (same arrange, empty alias map). The D-PG6-19 case is retitled "D-PG6-19: gives each loaded skill its stored identity, and a skill with no record or an unreadable file no name" and now expects only the recorded skill in `names.skills`. `unrecordedSkill` stays (both cases use it).
- `features/lib/skill-files.ts`: `removeStoredSkillNames(file)` removes the one top-level `pi-claude-marketplace:` line from a staged `SKILL.md` frontmatter through a temporary file and a rename, and throws when the frontmatter holds zero or several such lines. `isStoredNamesLine` is exported for the step's assertion. The file overview now mentions the staged-file edit.
- `features/step_definitions/skill/aliases.steps.ts`: new `Given "the staged skill {string} of the {word} scope holds no stored names"`, which resolves `<scopeRoot>/pi-claude-marketplace/resources/skills/<name>/SKILL.md` through `this.scopeRoot(scope)`, calls the helper, and asserts that no stored-names line remains. The file overview now names both topics.
- `features/skill/aliases.feature`: new scenario "A skill whose staged file holds no stored names gets no alias (RMV-04)", after "A skill no longer answers to the name its plugin prefix was cut from". 12 to 13 scenario headers.

## Failing without the change

The new scenario "A skill whose staged file holds no stored names gets no alias (RMV-04)" was run on the tree before the source change (the lib helper, step, and scenario in place, `skill-alias-state.ts` unchanged), adapter profile: 1 scenario failed, 13 steps passed, 1 failed. The failing step was `Then the model receives these calls:`. The model received `<skill name="demo-greet" ...>Greet the person named in the arguments.\n\nARGUMENTS: Ada\n</skill>` in place of `/demo:greet Ada`, because `legacyAliases` cut `greet` from `demo-greet` and mapped `demo:greet` to the skill. The `Given` that removes the stored names passed, so the precondition held.

After the change, `features/skill/aliases.feature` passes under the adapter profile: 15 scenarios (the 13 headers, the Outline expanding to 3), 197 steps.

## Deleted tests

- "DC-25: a skill staged without a record under a plugin name that names no skill has no alias": its subject was `skillSuffix`'s refusal of a plugin name that names no skill, which no longer exists. The converted case "RMV-04 / D-CF2-02: a skill staged without a record has no alias" covers the no-alias outcome for every unrecorded skill.

## Orphans

None. `npx fallow dead-code` (through `npm run fallow`) passed after the deletion. `generatedSkillName` keeps its other consumers.

## Stragglers

None.

## Verification

- Task 1 verify: `npm run typecheck`, the unit test (54 pass), `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts`, `npm run lint`, `npm run fallow` (dupes included), and `npm run check:features` all exit 0. `npm run test:cucumber:profile -- --profile adapter features/skill/aliases.feature` exits 0 (15 scenarios). `--profile builtin` exits 0 with 0 scenarios: the builtin profile in `cucumber.json` runs only `@mcp` or `@builtin-only` scenarios, and this file has neither tag.
- Commit hook: `npm run check:commit` passed.
- Acceptance counts on the tree after the commit: `legacyAliases|skillSuffix|generatedSkillName` 0 (was 6), scenario headers 13 (was 12), `holds no stored names` in the steps 1 (was 0), `legacy alias` 0 (was 1). The baselines at e52478ff equal the plan's baselines taken at 2c2ef40c.
- `git diff 2c2ef40c -- extensions/pi-claude-marketplace/edge/skill-aliases.ts` is empty.
- Task 2: `npm run check` on the tree at 37a67f51 exits 0: every `check:static` member passed (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features), then `test:unpaired`, `test:integration`, cucumber adapter (2569 scenarios passed) and builtin (249 scenarios passed), and `test:coverage:direct:all` (403 merged records). No fix commit was needed.

## Deviations from Plan

None in behavior. Notes:

- The plan's `<verify>` runs the builtin profile on `features/skill/aliases.feature`; by `cucumber.json` that run selects no scenario. It still exits 0, so the verify command passes, but the new scenario is proven under the adapter profile only. The scenario is not MCP-dependent, so the extension's skill alias path is the same under both profiles.
- The plan's commit protocol writes the message to `$(git rev-parse --git-dir)/<name>.msg`. The worktree isolation guard refused writes to the git directory, so the message file went to the session scratchpad, as the shared dispatch instructions direct. The plan commit ledger file was not written for the same reason; the base is recorded here as `plan_head_before`.

## Judgement calls

- The lib helper also refuses a frontmatter with more than one stored-names line, not only zero, so the Given cannot silently leave one behind.
- The step asserts through `isStoredNamesLine` with a whole-value compare (`deepStrictEqual(lines.filter(isStoredNamesLine), [])`) rather than a substring check, per the cucumber step rules.
- The key name stays a private constant of `skill-files.ts`; the step imports the line predicate, not the key, so the key is spelled once in the harness.
- A one-line comment on `SKILL_KIND.names` cites RMV-04 / D-CF2-02, because the empty arm is the retired residual and a reader would otherwise look for the fallback.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-05-03 is mitigated: a staged file without a validated record no longer claims a name derived from its file name; the converted unit case and the new scenario show it.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts, features/skill/aliases.feature, features/step_definitions/skill/aliases.steps.ts, features/lib/skill-files.ts, test/orchestrators/skill-alias-state.test.ts
- FOUND: 37a67f51 (ancestor of HEAD)
