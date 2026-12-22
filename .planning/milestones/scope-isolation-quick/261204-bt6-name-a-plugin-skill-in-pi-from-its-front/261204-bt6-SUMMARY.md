---
quick_id: 261204-bt6
phase: quick-261204-bt6
plan: 01
subsystem: bridges/skills, domain/skill-tokens
tags: [skills, naming, D-SKN-01, D-CF2-01, D-CF2-02]
status: complete
requires: []
provides:
  - "A plugin skill's Pi name comes from its frontmatter `name`: `/skill:<plugin>-<name>`"
  - "bridges/skills/source-frontmatter.ts: the one reading of a skill's source frontmatter"
  - "`skillsByFolderName`: a same-plugin reference that spells the folder finds the renamed skill"
affects:
  - the skills, commands, and agents bridges
  - the generated names that install, update, and reinstall record
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/skills/source-frontmatter.ts
    - test/bridges/skills/source-frontmatter.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/skills/discover.ts
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - extensions/pi-claude-marketplace/bridges/skills/types.ts
    - extensions/pi-claude-marketplace/domain/skill-tokens.ts
    - extensions/pi-claude-marketplace/bridges/commands/stage.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
    - extensions/pi-claude-marketplace/bridges/agents/stage.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
    - test/bridges/skills/discover.test.ts
    - test/bridges/skills/stage.test.ts
    - test/domain/skill-tokens.test.ts
    - test/bridges/agents/convert.test.ts
    - test/bridges/agents/skill-preload.test.ts
    - test/bridges/agents/stage.test.ts
    - test/bridges/commands/stage.test.ts
    - test/bridges/commands/staged-command.test.ts
    - test/orchestrators/plugin/discover-names.test.ts
    - features/skill/frontmatter.feature
    - features/skill/aliases.feature
    - features/skill/project-trust.feature
    - features/slash-command/aliases.feature
    - docs/skills-commands-compatibility.md
    - .planning/PROJECT.md
    - .planning/codebase/CONVENTIONS.md
    - CHANGELOG.md
decisions:
  - "D-SKN-01 (user decision 2026-12-04, amends D-CF2-01): the Pi name of a plugin skill follows Pi's own rule, the frontmatter `name` first and the folder second"
metrics:
  completed: 2026-12-04
actuals:
  tasks: 6
  commits: 1
plan_head_before: acc2461c2
plan_head_after: dc13c204c
---

# Quick Task 261204-bt6: Name a plugin skill in Pi from its frontmatter name Summary

A plugin skill now has the Pi name that Pi gives a skill it loads itself: `/skill:<plugin>-<name>`, from the `name` of the skill's frontmatter. The folder names the skill only when the frontmatter has no usable `name`. The Claude Code names of D-CF2-02 do not change.

## The rule (D-SKN-01)

1. The D-07 first-wins dedup runs on the folder names, as before. Every admitted skill's folder name is reserved.
2. In discovery order, a skill takes `generatedSkillName(<plugin>, <name>)` when no folder name and no earlier skill holds it.
3. Otherwise the skill keeps the name of its folder, with no warning. This covers a file that cannot be read, a frontmatter that does not parse after the SKFM-01 repair, a `name` that is not a string or has no ASCII letter or digit, a `name` that `generatedSkillName` refuses, a `name` that is another skill's folder, and a `name` that an earlier skill took.

A reference that spells the folder (`<plugin>:<folder>`, `skill:<folder>`, an agent's `skills:` entry) still finds the skill. Discovery returns `skillsByFolderName`, a map from the name the folder generates to the installed Pi name, and `resolveSkillReference` reads it. Because every folder name is reserved, a key of that map is never the Pi name of another skill.

There is no migration. An installed plugin gets the new names at its next update or reinstall.

## What changed

| Area | Change |
| ---- | ------ |
| `bridges/skills/source-frontmatter.ts` (new) | `parseSkillSourceFrontmatter`: Pi's `parseFrontmatter`, then one retry after the SKFM-01 colon repair. Discovery and staging both call it, so the name discovery chose is the name staging reads |
| `bridges/skills/discover.ts` | Names the admitted skills by the rule above. `DiscoverPluginSkillsResult` gained `skillsByFolderName` |
| `bridges/skills/stage.ts` | Reads the source through the new module. Passes the map into the reference names |
| `domain/skill-tokens.ts` | `InstalledReferenceNames.skillsByFolderName`, read by `resolveSkillReference` |
| Commands and agents bridges, `discover-names.ts` | Carry the map to their reference rewrites and to the agent `skills:` preloads |
| `features/skill/frontmatter.feature` | The listing scenario now expects the frontmatter name. Three new scenarios: a shared `name`, a `name` that is another skill's folder, and a folder reference to a renamed sibling |
| `features/skill/aliases.feature`, `project-trust.feature`, `features/slash-command/aliases.feature` | Skills whose `name` differs from the folder now show the new Pi name |

The scenario for a `name` that is another skill's folder passes with and without the change. It guards the reservation of folder names. The other new scenarios fail without the change.

## Deviations

- The plan was written and run inline, with no planner or executor subagent, because the user edits the main checkout at the same time. The work is in the worktree `.claude/worktrees/skill-frontmatter-name` on `features/skill-frontmatter-name`, stacked on `features/subagents-floor`.
- The work was committed as `dc13c204c` after the user said to commit it.
- `README.md` and `README.es.md` are untouched (see the plan's `<out_of_scope>`). Their skill rule and the `name: baz` example row still state the folder rule and are owed after the user's rewrite lands.
- Two `fallow-ignore-next-line code-duplication` markers were removed, one in `bridges/skills/stage.ts` and its twin in `bridges/commands/stage.ts`. The skills side no longer has the shape the two bridges shared there, and `fallow dupes` reports no clone group without the markers. `.planning/codebase/CONVENTIONS.md` now counts 52 markers, 23 of them `code-duplication`.

## Verification

Measured on macOS (Darwin 27.2.0, Node v26.14.0) on the tree that `dc13c204c` commits: `npm run check` exited 0. The `adapter` cucumber profile passed (2506 scenarios, 7 skipped by the Linux-only step), the `builtin` profile passed (262 scenarios), and direct coverage passed for every source-test pair.

An earlier full run failed on one scenario, `features/slash-command/aliases.feature:99`, which expected the folder name of a skill whose frontmatter has `name: fancy`. Its expected text now names `demo-fancy`.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
