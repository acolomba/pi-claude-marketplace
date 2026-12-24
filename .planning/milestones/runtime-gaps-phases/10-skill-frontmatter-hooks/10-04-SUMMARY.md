---
phase: 10-skill-frontmatter-hooks
plan: 04
subsystem: skills
tags: [skills, domain, discovery, refactor, hooks, staged-record]
status: complete
requires: [10-02]
provides:
  - "`domain/skill-discovery.ts`: `discoverPluginSkills`, `DiscoverPluginSkillsResult`, `DiscoveredSkill`, `skillIdentityName`, `commandUpstreamNames` (D-RG10-05)"
  - "`domain/skill-source-frontmatter.ts`: `parseSkillSourceFrontmatter`, `ParsedSkillFrontmatter`, `ReadableSkillSource`"
  - "R23: `writeSkillRecord` leaves out a `hooks` value that `JSON.stringify` cannot write, so the install goes on"
affects: [10-05, 10-13, 10-14]
tech-stack:
  added: []
  patterns:
    - "the resolver's input (which skills install stages) is a domain module, so `domain/` can read it without a bridge import"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/skill-discovery.ts
    - extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts
    - test/domain/skill-discovery.test.ts
    - test/domain/skill-source-frontmatter.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/skills/skill-names.ts
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - extensions/pi-claude-marketplace/bridges/skills/types.ts
    - extensions/pi-claude-marketplace/bridges/skills/index.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
    - test/bridges/skills/skill-names.test.ts
    - test/bridges/skills/stage.test.ts
    - test/bridges/skills/index.test.ts
    - test/architecture/declared-component-path-overlap.test.ts
key-decisions:
  - "R23 applied: a skill `hooks` value that JSON cannot hold (a value that refers to itself, a BigInt) is left out of the staged record; the skill stages with the record line of a skill without hooks and the install goes on"
  - "D-RG10-05 applied: skill discovery and the skill source frontmatter parse live in `domain/`; `bridges/skills/types.ts` re-exports `DiscoveredSkill`; the skills barrel no longer re-exports `discoverPluginSkills`"
requirements-completed: []  # FMRUN-08 stays open until the resolver degrade lands
duration: 25min
completed: 2026-12-20
actuals:
  tokens: 11164
  tasks: 2
  commits: 2
plan_head_before: 66a185fc5c76908060138c917ba616e57322ce3d
plan_head_after: f618a6f745f6ef4d392fe219e15465ca9fbf6c08
---

# Phase 10 Plan 04: Skill Discovery Move Summary

**Skill discovery and the skill source frontmatter parse now live in `domain/` (D-RG10-05), so the resolver can judge only the skills that install stages; before the move, one extra fix (R23) lets a plugin install again when a skill's `hooks` value cannot be written as JSON.**

## Performance

- **Duration:** about 25 min
- **Tasks:** the R23 fix and the plan's one task
- **Files:** 4 moved (2 source, 2 test), 9 changed

## Commits

| Step | Commit | Title |
|------|--------|-------|
| R23 fix | d7954e3b | fix(skills): install a skill whose hooks JSON cannot hold |
| Task 1 | f618a6f7 | refactor(skills): move skill discovery to the domain layer |

## R23 fix: a `hooks` value that cannot be stored (d7954e3b)

Plan 10-02 made install fail with "Converting circular structure to JSON" for a skill whose `hooks` value refers to itself (`hooks: &loop {Stop: *loop}`). Ruling R23 says an install never fails because of a skill's `hooks` value.

- `skill-names.ts`: the new private `recordJson` writes the record JSON with `hooks`; when `JSON.stringify` throws, it writes the record without `hooks`. `writeSkillRecord` uses it, and its read-back check still compares the line it wrote. A skill whose value cannot be stored gets the same record line as a skill without hooks, so it starts no hooks (R11's path).
- `skill-names.test.ts`: the case that pinned the throw became two cases, a value that refers to itself and a value that holds a BigInt; each pins the record line of a record without hooks and a read-back without the member.
- `stage.test.ts`: a new case stages a plugin with `alpha` (a looping value) and `beta` (`hooks: {Stop: []}`): `alpha` ends with the plain record line, and `beta`, the later sibling, keeps its own `hooks` member.

### Red run

Red (tests changed, source of HEAD 66a185fc): 3 of 118 cases failed:

- `D-RG10-02: writes the record without hooks when the hooks value refers to itself` (`TypeError: Converting circular structure to JSON`)
- `D-RG10-02: writes the record without hooks when the hooks value holds a BigInt` (`TypeError: Do not know how to serialize a BigInt`)
- `D-RG10-02: stages a skill whose hooks refer to themselves without hooks, and its later sibling with its own` (`TypeError: Converting circular structure to JSON`, the whole stage failed)

Green: 118 of 118. The red run is the guard mutation of the `catch` (removing it is the code of HEAD).

### Verify

- `npm run test:coverage:direct` for `skill-names.test.ts` and `stage.test.ts`: exit 0 (100% direct coverage).
- `npm run lint` and `npm run fallow`: exit 0. The commit hook's `npm run check:commit` passed.

## Task 1: the move (f618a6f7)

- `git mv` of `bridges/skills/discover.ts` to `domain/skill-discovery.ts` and of `bridges/skills/source-frontmatter.ts` to `domain/skill-source-frontmatter.ts`, with their tests to `test/domain/`. `git log --follow` shows the earlier history of both.
- `skillIdentityName`, `commandUpstreamNames`, and the seven private helpers that only `commandUpstreamNames` uses (`isCommandFile`, `directoryBasenames`, `lstatTolerant`, `isDeclaredCommandFile`, `declaredBasenames`, `isNameableMapKey`, `mapEntryNames`) moved from `skill-names.ts` into `domain/skill-discovery.ts`, byte for byte; their describe blocks and the `allocateRoot` helper moved into `test/domain/skill-discovery.test.ts`. `skill-names.ts` keeps `frontmatterNameAliases`, `declaresFrontmatterName`, `createSkillNameClaims`, the record writer and reader, and their tests; its now-unused imports are gone.
- `DiscoveredSkill` moved from `bridges/skills/types.ts` into `domain/skill-discovery.ts`; `types.ts` re-exports it, so `stage.ts` and `types.test.ts` keep their import.
- Imports: `stage.ts` imports discovery, the name helpers, and the frontmatter parse from the domain modules; `discover-names.ts` imports `discoverPluginSkills` from `domain/skill-discovery.ts`; the skills barrel drops its re-export; `index.test.ts` drops both imports, the union member, and the identity case (its union now matches the barrel's four exports); the architecture test imports from the new path.
- New import edges: `domain/skill-discovery.ts` imports only `domain/` (`name.ts`, `resolver-types.ts`, `skill-source-frontmatter.ts`) and `shared/` (`bom.ts`, `command-map-key.ts`, `fs-utils.ts`); `domain/skill-source-frontmatter.ts` imports `platform/pi-api.ts` and `shared/frontmatter-repair.ts`. The fallow `domain` zone allows `shared` and `platform`; ESLint BLOCK C allows the same. `bridges/skills` and `orchestrators/` may import `domain/`. No module imports `platform/git`, so the BLOCK F network rule has nothing to report.

### Verify

- Unit run of the `<verify>` set (moved tests, `test/bridges/skills/*.test.ts`, `discover-names.test.ts`, the architecture test): 293 of 293 pass.
- `npm run test:coverage:direct`: exit 0 for `skill-discovery.test.ts`, `skill-source-frontmatter.test.ts`, `skill-names.test.ts`, `stage.test.ts`, `types.test.ts`, `index.test.ts`, and `discover-names.test.ts`.
- `npm run typecheck`, `npm run lint`, `npm run fallow`, `npm run test:corresponding`: exit 0.
- Both old source paths are gone (`test ! -e`).
- `npm run test:cucumber:profile -- --profile adapter features/skill/collisions.feature features/skill/listing.feature`: 14 of 14 scenarios, 152 steps pass.
- The commit hook's `npm run check:commit` passed.

No scenario is new, so no five-run check applied.

## Deviations from Plan

**1. [Orchestrator note] The R23 fix ran before the plan's task, in its own commit**
- **Found during:** dispatch (ruling R23, added after plan 10-02).
- **Fix:** see "R23 fix" above.
- **Files modified:** `bridges/skills/skill-names.ts`, `test/bridges/skills/skill-names.test.ts`, `test/bridges/skills/stage.test.ts`
- **Commit:** d7954e3b

**2. [Comment only] Four comment edits in the moved and changed files**
- **Found during:** Task 1.
- **Issue:** after the move, the header of `domain/skill-discovery.ts` said "this bridge" three times, and the header of `stage.ts` said the collision is "decided in `discover.ts`".
- **Fix:** "this bridge skips it" became "discovery skips it", "this bridge's own name helpers" became "this module's own name helpers", "so does this bridge" became "so does this module", and `stage.ts` names `domain/skill-discovery.ts`. No function body changed; `git show -M f618a6f7` shows only renames, path comments, these comment words, import lines, and moved blocks.
- **Commit:** f618a6f7

**3. [Prettier, lint] Formatting of two test files**
- Prettier put the four-member union of `index.test.ts` on one line, and ESLint's `import-x/order` moved the new import of the architecture test below `plugin-resolver.ts`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-10-09: `assertSafeName`, the `lstat` checks of a regular skill file and a self skill directory, and the tolerant directory read moved unchanged; the moved tests pin them.

## Questionable decisions

- **10.19** A `hooks` value that JSON cannot hold (a value that refers to itself, a BigInt) is left out of the record in the writer, silently here, and the install goes on; other option: store `null`, which would change the record line.
- **10.20** The R17 move ran as its own plan, not left out; other option: keep discovery in the bridge and let the resolver judge every skill folder.
- **10.21** `bridges/skills/types.ts` re-exports `DiscoveredSkill` so its two readers keep their import; other option: point them at the domain module.

## What the next plans must know

- The resolver (10-13) can call `discoverPluginSkills` from `domain/skill-discovery.ts` and `parseSkillSourceFrontmatter` from `domain/skill-source-frontmatter.ts` without a bridge import. Discovery reads each skill's `SKILL.md` for its `name` only; it does not return the parsed frontmatter, so the resolver reads it once more for `hooks`.
- A skill with a `hooks` value that `JSON.stringify` cannot write has no `hooks` member in its record. The install lines (10-14) should name such a value; nothing does yet. A resolver that reads the source frontmatter sees the value itself, so it must treat such a value as one that will not run, the same as the record does.
- The skills barrel (`bridges/skills/index.ts`) exports four names now: `abortPreparedSkills`, `commitPreparedSkills`, `prepareStageSkills`, `unstagePluginSkills`.
- Out of scope and left as they were: the comment above `pathExists` in `shared/fs-utils.ts` names "the skills `discover.ts`" (and discovery does not import `pathExists`); `docs/research/` pages cite old `bridges/skills/discover.ts` line numbers; `.planning/codebase/` does not list the new domain modules.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/domain/skill-discovery.ts (contains `export async function discoverPluginSkills`)
- FOUND: extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts (contains `export function parseSkillSourceFrontmatter`)
- FOUND: test/domain/skill-discovery.test.ts, test/domain/skill-source-frontmatter.test.ts
- GONE: extensions/pi-claude-marketplace/bridges/skills/discover.ts, extensions/pi-claude-marketplace/bridges/skills/source-frontmatter.ts
- FOUND: commits d7954e3b and f618a6f7 are ancestors of HEAD
