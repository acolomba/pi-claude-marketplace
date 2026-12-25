---
phase: 10-skill-frontmatter-hooks
plan: 02
subsystem: skills
tags: [skills, hooks, staged-record, install]
status: complete
requires: []
provides:
  - "`StoredSkillRecord.hooks`, the optional raw `hooks` value of a skill's source frontmatter (D-RG10-02)"
  - "`RECORD_SCHEMA` member `hooks: Type.Optional(Type.Unknown())`, written and read last"
  - "`stage.ts` passes the raw value, read before the SK-4 substitution, to `writeSkillRecord`"
affects: [10-05, 10-07, 10-11, 10-13, 10-14]
tech-stack:
  added: []
  patterns:
    - "the record keeps a value from the source frontmatter that the substitution of the staged file would change"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/skills/skill-names.ts
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - test/bridges/skills/skill-names.test.ts
    - test/bridges/skills/stage.test.ts
key-decisions:
  - "D-RG10-02 applied in part: install writes the raw `hooks` value of a skill's source frontmatter, whatever it is, into the staged record as its last member; a skill without the key, a degraded skill, and a record from an earlier release have none"
requirements-completed: []  # FMRUN-06 stays open until the skill hooks run
duration: 13min
completed: 2026-12-20
actuals:
  tokens: 2844
  tasks: 1
  commits: 1
plan_head_before: f8e5a280445f9f99fc21bddc0df9efc12de5441f
plan_head_after: 3cdcf1a61dba997afd03035c4ecf0b896916a8a1
---

# Phase 10 Plan 02: Skill Hooks Record Summary

**The staged skill record now ends with the raw `hooks` value of the skill's source frontmatter, read before the SK-4 substitution, so a later start sees `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` as the plugin wrote them; a skill without `hooks` keeps its record line byte for byte.**

## Performance

- **Duration:** about 13 min
- **Tasks:** 1 of 1
- **Files modified:** 4 (2 source, 2 test)

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 3cdcf1a6 | feat(skills): keep a skill's raw hooks in its staged record |

## Task 1: the record member (3cdcf1a6)

- `skill-names.ts`: `RECORD_SCHEMA` gains `hooks: Type.Optional(Type.Unknown())` as its last member, and `StoredSkillRecord` gains `readonly hooks?: unknown` with a doc comment (D-RG10-02). `writeSkillRecord` writes `hooks: record.hooks` last; `JSON.stringify` leaves out an undefined value, so a record without hooks writes the same line as before. `readSkillRecord` returns `hooks` last, and only when the stored value has the key (`Object.hasOwn`). The read-back check is unchanged and now also compares the hooks.
- `stage.ts`: inside the `parsed !== undefined` branch, the source frontmatter's `hooks` is taken when the key is present (`Object.hasOwn`), into `rawHooks`, which is spread into the `writeSkillRecord` call. The value comes from the source frontmatter, so the substitution of the staged file (`substituteClaudeContent`) does not reach it. A degraded skill takes none. The comment above the record write names D-RG10-02.

### Red run

Red (tests added, source unchanged): 12 of 116 cases failed, each because the record had no `hooks` member (the written line ended at `"pluginData":...}`):

- `D-RG10-02: reads back a mapping with nested arrays as written`
- `D-RG10-02: reads back a command with single and double quotes as written`
- `D-RG10-02: reads back non-ASCII text as written`
- `D-RG10-02: reads back unexpanded plugin data text as written`
- `D-RG10-02: reads back an empty mapping as written`
- `D-RG10-02: reads back null as written`
- `D-RG10-02: reads back a string as written`
- `D-RG10-02: reads back line breaks and separators inside a string as written`
- `D-RG10-02: reads back a __proto__ key the way the first parse read it`
- `D-RG10-02: throws, writing nothing, when the hooks value refers to itself`
- `D-RG10-02: stores the raw hooks in the record while the staged hooks key is substituted`
- `D-RG10-02: stores a hooks key with no value as null`

Two new cases passed in the red run, as guards of what must not change: `D-RG10-02: keeps the record line of a record without hooks, and reads it back without the member` and `D-RG10-02: stores no hooks for a skill whose frontmatter does not parse`.

Green: 116 of 116.

### Guard mutations

Each source file was copied to the gitignored `tmp/red-run/` first, mutated, tested, restored from the copy, and checked with `cmp -s` (identical) before the green run.

| Mutation | Cases that failed |
|----------|-------------------|
| `stage.ts` reads `hooks` from the staged content after the substitution | 1: the substituted-key case |
| `stage.ts` takes the value only when it is not null (a mapping-only style gate) | 1: the null case |
| `readSkillRecord` drops the member | 11: every round trip and both stage cases that read it |
| `writeSkillRecord` writes `hooks` first | 11: the same (the read-back check throws) |

### Verify

- `node --import scripts/isolated-pi-home.mjs --test` on both test files: 116 pass.
- `npm run test:coverage:direct` for `skill-names.test.ts` and `stage.test.ts`: pass (100% direct coverage).
- `npm run typecheck`: exit 0.
- Count gate: one non-comment line with `hooks: Type.Optional(Type.Unknown())` in `skill-names.ts`.
- `npm run test:cucumber:profile -- --profile adapter` on `features/skill/model-reads.feature`, `root-source-entries.feature`, and `sibling-links.feature`: 28 of 28 scenarios pass, no pinned record line changed. `features/skill/frontmatter.feature` (its one skill with `hooks: {}` now stores the member; no record line is pinned there): 25 of 25.
- `npm run lint` and `npm run fallow`: exit 0. The commit hook's `npm run check:commit` passed.

### Odd values checked by hand

Through Pi's `parseFrontmatter` (the `yaml` package), the JSON of these values reads back the same: DEL, C1 controls and NEL, U+2028 and U+2029, U+FEFF inside a string, a lone surrogate, NUL, tab, a 200,000-character string, an astral character, a `__proto__` key, and `Infinity` (written and read as `null`). A value that refers to itself through a YAML anchor makes `JSON.stringify` throw (see Questionable decisions). A large value makes the record line as large as the value: the model, when it reads the staged `SKILL.md`, sees the hooks twice (T-10-04, accepted).

## Deviations from Plan

**1. [Simplification] The writer does not test `Object.hasOwn(record, "hooks")`**
- **Found during:** Task 1, after the guard mutations.
- **Issue:** Step 3 of the plan writes the member only when the record has it. `JSON.stringify` already leaves out an undefined property, so `hooks: record.hooks` writes the same bytes in both cases, and the branch could not be told apart by any test.
- **Fix:** The writer writes `hooks: record.hooks` with a one-line comment saying why a record without hooks keeps its line. The reader keeps `Object.hasOwn`, which matters there (a record without the key must not read back with an own `hooks: undefined`).
- **Commit:** 3cdcf1a6

**2. [Added case] A self-referencing hooks value**
- **Found during:** Task 1, while checking odd values.
- **Issue:** A YAML anchor cycle cannot be written as JSON; the plan's behavior list does not name it.
- **Fix:** No code change. A unit case pins that the write throws a `TypeError`, so the behavior changes only on purpose. Recorded as a questionable decision.
- **Commit:** 3cdcf1a6

## Known Stubs

None. Nothing reads `record.hooks` yet; the start reads it from the typed start on.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **10.17** The record keeps every value of the `hooks` key (a mapping, a string, a list, or `null`), not only a mapping, as the plan says; the start judges whether it can run and can name a bad value. Other option: only a mapping, so a bad value looks like no hooks.
- **10.18** A `hooks` value that refers to itself through a YAML anchor stops the install with "Converting circular structure to JSON"; before this change the plugin installed and dropped the field. Kept as fail-closed and pinned by a unit case. Other option: write no member (or `null`) for a value JSON cannot hold, so the plugin installs and the hooks do not run. The resolver step that lets a plugin install with `--partial` should check this case, because a partial install would still stop at the record write.

## What the next plans must know

- `readSkillRecord(frontmatter)?.hooks` is `unknown`: any JSON value, `null` included. A record with no `hooks` key is either a skill without hooks or a record from an earlier release (R11); the two read the same.
- The value is raw: `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, and `${user_config.*}` are not substituted. The staged `hooks:` key in the same file is substituted and must not be read for hooks.
- A degraded skill has no member, even when its broken frontmatter held a `hooks` key.
- A cyclic `hooks` value throws at `writeSkillRecord` (see 10.18).

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/bridges/skills/skill-names.ts (contains `hooks: Type.Optional(Type.Unknown())`)
- FOUND: extensions/pi-claude-marketplace/bridges/skills/stage.ts (contains `...rawHooks`)
- FOUND: commit 3cdcf1a6 is an ancestor of HEAD
