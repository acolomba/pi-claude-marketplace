---
phase: 02-every-row-and-the-corrected-documents
plan: "01"
subsystem: docs
tags: [parity-ledger, gate, plugin-options, dependencies, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
provides:
  - "The 46 rows of the components and options of a plugin, with their page and their map"
  - "A gate that takes rows about behavior with no name, and that compares handler types, component kinds, and agent fields with the code"
  - "Four scenario outlines and scenarios about option forms, pre-releases, and a dependency that starts enabled"
affects: [the other areas of the ledger, the correction of the documents, the milestone audit]

actuals:
  tokens: 22061
  tasks: 3
  commits: 4
  plan_head_before: a22c5661f8c44004c0a7dbe9776c99d142feb11a
  plan_head_after: 06e7d2daa4ca77e898f122fd0fb99458485a6212

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/plugin-components.json
    - docs/parity/plugin-components.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/plugin-components.json
  modified:
    - scripts/check-parity-ledger.mjs
    - scripts/parity-pages.mjs
    - docs/parity/README.md
    - docs/parity/hook-events.md
    - .planning/codebase/STACK.md
    - features/plugin/options.feature
    - features/plugin/install-dependencies.feature

key-decisions:
  - "The title and the description of an option work with a limit, because no dialog shows them"
  - "The row about options in MCP servers has three limits, one for each reason"
  - "The row of an option's default says that hooks read it here and not in Claude Code"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The 46 capabilities of plugin components and options stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check plugin-components, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The gate refuses a row that contradicts the handler types, the component kinds, or the agent fields of the code"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "the trials with planted rows, below"
        status: pass
    human_judgment: false
  - id: D3
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run plugin-components: 4 new scenarios, 19 runs passed"
        status: pass
    human_judgment: false

duration: 18min
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 01: Components and options of a plugin Summary

**46 ledger rows for plugin components, dependencies, and options, a gate that compares three more code tables, and four new scenarios that run 19 cases**

## Commits

| Commit | Task | What |
| --- | --- | --- |
| `83c7f31` | 1 | The gate takes `<area>.behavior.<words>` and `cli.plugin.<command>`; the section "Open"; the first 6 rows |
| `a894f9a` | 2 | The gate compares handler types, component kinds, and agent fields with the code |
| `6bfc9ea` | 3 | The other 40 rows and the new scenarios |
| `06e7d2d` | 3 | A correction of my own note about the default of an option |

PLDG-03 is shared with the other areas, so it is not marked complete.

## The rows

Output of `node 02-area.mjs check plugin-components`:

```text
plugin-components: 46 rows: declined 5, open 14, shipped 10, shipped-with-limit 17
the seed: 46 rows: declined 5, open 14, shipped 12, shipped-with-limit 15
Departures from the seed: 3
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 6
```

Departures:

- `manifest.userConfig.title` and `manifest.userConfig.description`: from `shipped` to `shipped-with-limit` (POPT-01). The parser only checks that the field is there, and nothing shows it, because no dialog exists.
- `plugin.behavior.options-in-mcp-servers`: two more limits. A server that an option would make start with `~` is left out (PMCP-02). An option inside the default of a variable stays as written (PLDG-07, BACKLOG MCPOPTFALLBACK-01).

No row waits under PLDG-10.

Thin evidence, for the reviewer to open first:

- `manifest.userConfig.min` and `manifest.userConfig.max`: the field is read and its form is checked. No scenario compares a value with the bound, because nobody can enter one.
- `plugin.behavior.node-and-bun-packages`: shown for npm and for a hook only. No scenario installs from a `bun.lock`, and none starts an MCP server that loads a package.
- `plugin.behavior.missing-dependencies-are-installed`: I found no scenario by title that shows the limit alone, a reload that installs nothing. I did not read every reload scenario.
- `plugin.behavior.options-in-mcp-servers`: the limit about the default of a variable rests on the backlog item, which was read in the source and not run.
- `plugin.behavior.bin-folder-on-the-path`: shown for the bash tool.

## New scenarios

Four of the eight that the plan allows.

| Scenario | Rows | Cases | Seen failing |
| --- | --- | --- | --- |
| `options.feature`: A hook receives the declared default of an option of `<declaration>` | `default`, `type` and its five types, `min`, `max`, `multiple`, `options` | 8 | All 8 with a wrong expected value. Six failed when the schema of the code lost the forms; the other two, string and plain number, use forms that stayed |
| `options.feature`: Info shows a plugin as unavailable when its option declares `<fault>` | `description`, `type`, `min`, `max`, `multiple`, `options` | 7 | All 7 with a wrong expected value, and all 7 when the parser checked nothing |
| `install-dependencies.feature`: Installing a plugin with the dependency `<dependency>` takes the release `<release>`, because only a range that names a pre-release admits one | `plugin.behavior.pre-releases` | 3 | All 3 with a wrong expected value |
| `install-dependencies.feature`: Installing a plugin starts its dependency enabled although the dependency sets defaultEnabled to false | `plugin.behavior.dependency-starts-enabled` | 1 | With a wrong expected value. As a contrast, a direct install of the same dependency asks for no reload, so the field has its effect there |

The changes to the code were for these trials only and were restored. No file under `extensions/` differs from the base.

## Trials of the gate

Task 1, in a scratch copy, a row that cites a title that does not exist:

```text
plugin.behavior.words-of-our-own: cites a scenario that does not exist: features/plugin/install.feature :: No such scenario
```

Task 2, in a scratch copy with planted rows:

```text
hook.type.lambda: names no handler type of CLAUDE_HANDLER_TYPES in the code
hook.type.lambda.part: names no handler type of CLAUDE_HANDLER_TYPES in the code
hook.type.prompt: is "open", but RUNNABLE_HANDLER_TYPES in the code admits it
manifest.plugin.channels: is "shipped", but UNSUPPORTED_COMPONENT_KINDS in the code holds it
manifest.plugin.experimental.themes: is "shipped", but UNSUPPORTED_COMPONENT_KINDS in the code holds it
plugin.behavior.mods: is "shipped", but UNSUPPORTED_COMPONENT_KINDS in the code holds it
frontmatter.agent.maxTurns: is "shipped", but SUPPORTED_SOURCE_FIELDS in the code lacks it
cli.plugin.uninstall: cites no scenario that names /claude:plugin uninstall
cli.plugin.details: cites no scenario that names /claude:plugin info
```

Without the row `hook.event.Stop`, the gate says `hook.event.Stop: has no row`, as before.

## Acceptance criteria

| Task | Criterion | Result |
| --- | --- | --- |
| 1 | `CI=1 npm run --silent check:parity` prints `Parity gate passed.` | Yes |
| 1 | The page had `Open (2)`, `Works, with a limit (1)`, `Declined (1)`, `Works (2)` | Yes, after Task 1 |
| 1 | The two `grep` counts are at least 1 | Yes, 1 and 1 |
| 1 | A title that does not exist is refused | Yes, see the trial |
| 1 | The commit holds exactly seven files | Yes |
| 2 | The four `grep` counts are at least 1 | Yes |
| 2 | The findings about hook events have the same words | Yes |
| 2 | The header of the gate names the new tables | Yes |
| 2 | No file under `extensions/` or `test/` changed | Yes |
| 3 | `check` prints 46 rows | Yes |
| 3 | No `gap` and no `not-applicable` | Yes |
| 3 | This file names each new scenario, its row, and its failure | Yes |
| 3 | This file has the output of `check` | Yes, shortened: the reasons and the thin rows are in my words |
| 3 | `git status --porcelain -- parity docs/parity features` is empty | Yes |
| All | `CI=1 npm run --silent check:static` exits 0 with `Parity gate passed.` | Yes, at `06e7d2d` |
| All | A second render changes nothing | Yes |

I did not run the whole behavioral suite, as `02-METHOD.md` asks.

## Decisions Made

- `title` and `description` have a limit, although the seed calls them shipped. Their purpose is the text of a dialog, and there is none.
- The five types of an option, `min`, `max`, `multiple`, and `options` stay `shipped-with-limit`, as in the seed. A stricter reader could call `min` and `max` open, because no value is ever compared with them.
- `plugin.behavior.dependency-with-a-command-source` is proposed as not applicable, and `plugin.behavior.channel-answers-a-permission-question` as deferred. Both wait under PLDG-09.
- I ran the installed Claude Code 2.1.358 once, with an empty home folder, a false key, and an API address on this machine that nothing answers. The question was whether a hook gets the default of an option. It does not: there was no `CLAUDE_PLUGIN_OPTION_MODE`, and an exec-form hook failed with "isn't set".

## Deviations from Plan

**1. [Rule 1 - Bug] A wrong note about the default of an option**

- **Found during:** the reading of `02-DOC-CLAIMS.md` for this file, after the commit of Task 3.
- **Issue:** My note said that Claude Code gives hooks, skills, commands, and agents only saved values. Its changelog says that skills and agents use the default since 2.1.334.
- **Fix:** The note now names hooks only, on the strength of the run above.
- **Commit:** `06e7d2d`

`tidy` drops the text `settled` of a row that the seed did not guess, so what I read for `default`, `title`, and `missing-dependencies-are-installed` stands here and not in the map.

## For the maintainer

- `plugin.behavior.missing-dependencies-are-installed`: a reload installs nothing unless `autoapply` is on. The decision, APL-D1, names nobody, so the limit waits under PLDG-09.
- `plugin.behavior.options-in-mcp-servers`: no requirement covers an option inside `${NAME:-default}`. The limit stands under PLDG-07.
- D-PG10-19 keeps the default for hooks and for the text of skills and agents as a difference from Claude Code. Since 2.1.334 only the part about hooks is a difference.
- No row fails to work although the seed says that it works.

## Wrong sentences

Claim 79 of `02-DOC-CLAIMS.md` says that Claude Code uses the defaults of `userConfig` everywhere since 2.1.334. That is true for skills and agents, and not for hooks in 2.1.358. Its list of places also leaves these out:

- `docs/env-vars.md:304`: "Claude Code gives hooks, skills, commands, and agents saved values only". True for hooks. Skills and agents get the default since 2.1.334.
- `extensions/pi-claude-marketplace/domain/user-config.ts:12-14`: "Claude Code applies a default to MCP config only". It also applies it to language servers, skills, and agents.
- `extensions/pi-claude-marketplace/domain/user-config.ts:72-74`: "Claude Code gives hooks and content saved values only". True for hooks only.

These stay true and need no change for hooks: `docs/env-vars.md:139`, `docs/hooks-compatibility.md:1373`, `:1539`, and `:1547`. Line 1373 says "read in its binary and not run". It has now been run with 2.1.358.

I did not test commands apart from skills. The changelog names skills and agents only.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The four files that this plan created exist, and the four commits are on the branch.
