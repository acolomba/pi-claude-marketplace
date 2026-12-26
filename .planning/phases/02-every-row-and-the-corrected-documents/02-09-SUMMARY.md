---
phase: 02-every-row-and-the-corrected-documents
plan: "09"
subsystem: docs
tags: [parity-ledger, marketplaces, plugin-sources, cucumber]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method, the seed of the rows, the helper, and the gate that takes rows about behavior"
provides:
  - "The 94 rows of the marketplaces: 50 of the source forms, 44 of the catalog and its entries, with their page and their map"
  - "Three scenario outlines, 10 cases, about a ref and a sha of a git plugin source and about a ref of a marketplace in imported settings"
affects: [the correction of the documents, the milestone audit]

actuals:
  tokens: 32080
  tasks: 2
  commits: 4
  plan_head_before: 1ebc1480ea4f55a11ba27c6121f0cf5406b1293c
  plan_head_after: 39f1de75c86098408dab7a2967056a1d2a66f16b

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/marketplaces.json
    - docs/parity/marketplaces.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/marketplaces.json
  modified:
    - docs/parity/README.md
    - features/plugin/git-source.feature
    - features/plugin/import.feature

key-decisions:
  - "The owner of a marketplace is open, because no command shows it"
  - "The description of a catalog and of an entry work, although the seed called both open"
  - "A limit whose recorded decision the gate refuses names PLDG-09 and stands under For the maintainer"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The 94 capabilities of a marketplace, its entries, and its sources stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check marketplaces, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run marketplaces: 11 runs passed"
        status: pass
    human_judgment: false

duration: 37min
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 09: Marketplaces and plugin sources Summary

**94 ledger rows for the forms of a source, the fields of a catalog, and its entries, with ten departures from the seed and three new outlines that run 10 cases**

## Commits

| Commit | Task | What |
| --- | --- | --- |
| `abc1499` | 1 | The 50 rows of the source forms and the three outlines |
| `e9d5681` | 2 | The 44 rows of the catalog, its entries, and what it does |
| `7b7a45e` | -- | The first form of this SUMMARY |
| `39f1de7` | 2 | A correction of my own row: a plugin pinned with `sha` gets no submodules |

PLDG-03 is shared with the other areas, so it is not marked complete.

## The rows

Output of `node 02-area.mjs check marketplaces`:

```text
marketplaces: 94 rows: declined 1, open 51, shipped 31, shipped-with-limit 11
the seed: 94 rows: declined 1, open 51, shipped 36, shipped-with-limit 6
Departures from the seed: 10
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 7
```

Departures. The map has the full reason of each one.

| Row | Seed | Now | Why |
| --- | --- | --- | --- |
| `marketplace.behavior.hosted-catalog` | shipped | limits PLDG-07, PLDG-09 | An `http` catalog is refused, and an address without `.json` is taken as a git repository |
| `marketplace.source.url.url` | shipped | limits PLDG-07, PLDG-09 | The same two limits |
| `marketplace.source.file.source` | shipped | open PLDG-09 | `import` leaves out a marketplace with this object, seen in a trial |
| `marketplace.source.file.path` | shipped | limit PLDG-07 | The path works with `marketplace add` and not in imported settings |
| `marketplace.behavior.repeated-plugin-name` | shipped | limit D-PS-16 | The extension is stricter than Claude Code, which loads such a catalog |
| `marketplace.behavior.reserved-names` | shipped | limit PLDG-09 | An installed plugin goes on working when its marketplace takes a refused name later |
| `marketplace.entry.version` | shipped | limits PLDG-07, PLDG-09 | The two limits of `manifest.plugin.version` hold here too |
| `marketplace.entry.description` | open PMNF-01 | shipped | `list`, `search`, and `info` show it |
| `marketplace.field.description` | open PMNF-04 | shipped | `marketplace info` shows it, and a scenario compares it |
| `marketplace.field.owner` | limit PLDG-07 | open PLDG-09 | No command shows any part of it, so nothing works for a user |

One limit is new although its state is not: a source of `"."` alone is refused as an unsupported source. Claude Code takes it for the root of the marketplace. The row is `marketplace.behavior.plugin-source-relative-path`.

No row waits under PLDG-10.

The guessed limits of the seed. The map has a `settled` text for each of the five that the plan names and for `marketplace.entry.source`:

- `plugin-source-relative-path`: true. The plugin runs from the clone of the marketplace.
- `entry.hooks.path`: neither side loads these forms. The difference is that the install stops here without `--partial`.
- `entry.name`: the reason of the seed is wrong for the install, which applies the id rule of Claude Code. Only the listing differs.
- `field.name`: true. A name with a space can be added.
- `field.owner`: wrong. The row is now open.

Thin evidence, for the reviewer to open first:

- `marketplace.behavior.entry-is-the-manifest`: shown for `mcpServers` and `hooks`. `userConfig` was only read in the code.
- `marketplace.behavior.plugin-source-relative-path`: no scenario shows a script that changes with a marketplace update. The limit rests on the recorded plugin root and on the code.
- `marketplace.behavior.reserved-names`: the rule about the download folder `<owner>-<repo>` is not built. D-PL5-28 leaves it out, because no two checkouts share a folder here.
- `marketplace.entry.dependencies`: shown when the plugin is enabled. The install stands in a `Given`.
- `marketplace.entry.name`: no scenario has an entry and a `plugin.json` with two names.
- `marketplace.entry.strict`: no scenario writes `strict: true`. Two show the default.
- `marketplace.source.git-subdir.url`: shown for `https` addresses. No scenario shows the short form `owner/repo`, and the sentence does not name it.

## New scenarios

Three of the five that the plan allows.

| Scenario | Rows | Cases | Seen failing |
| --- | --- | --- | --- |
| `git-source.feature`: Installing a `<plugin source kind>` plugin whose source names a ref installs the release of that ref | `ref` of `github`, `url`, and `git-subdir` | 3 | All 3 with a wrong expected version |
| `git-source.feature`: Installing a `<plugin source kind>` plugin whose source names a ref and a sha installs the commit of the sha | `sha` of the same three | 3 | All 3 with a wrong expected version |
| `import.feature`: Importing settings that declare a `<source form>` marketplace at a `<ref kind>` adds it at that ref | `git` and `github` as marketplace sources | 4 | All 4 with a wrong expected description |

`run marketplaces` prints 4 new scenarios and 11 runs. The fourth is the scenario about `defaultEnabled` in an entry, which was in the base already.

Trials ran in a scratch feature file that was deleted: a marketplace name and a plugin name with a space, a source of `"."`, a bare source name with `metadata.pluginRoot`, an entry with a `version` that is a number, and an imported `file` source. All ran in the harness of the suite, with local stand-ins. Claude Code and Pi were not started by hand.

## Acceptance criteria

| Task | Criterion | Result |
| --- | --- | --- |
| 1 | `check marketplaces marketplace.source.` prints the count of the 50 rows | Yes |
| 1 | `CI=1 npm run --silent check:parity` prints `Parity gate passed.` | Yes |
| 1 | Each shipped source row cites a scenario whose source has that form | Yes. Each cited scenario was read in full |
| 1 | The commit holds the ledger, both pages, the map, and the changed feature files only | Yes, six files |
| 2 | `check marketplaces` prints `marketplaces: 94 rows` | Yes |
| 2 | No `gap` and no `not-applicable` in the counts | Yes |
| 2 | The map has a `settled` text for each of the five guessed limits | Yes |
| 2 | This SUMMARY has the output of `check`, the PLDG-10 rows, and the thin rows | Yes. No row is PLDG-10 |
| 2 | `git status --porcelain -- parity docs/parity features` prints nothing | Yes |

`CI=1 npm run --silent check:static` exits 0 on the commit `e9d5681`, and the hook ran it again for `39f1de7`. A second `parity:render` changes nothing. `parity/marketplaces.json` has 57,817 bytes, just under the 58 KB at which `check` asks for a split.

## Decisions Made

- `marketplace.field.owner` names PLDG-09 and not PMNF-04. The words of PMNF-04 could cover it, but its list of rows leaves K-03 out.
- `marketplace.entry.version` repeats the two limits of `manifest.plugin.version`, because one resolution serves both.
- `marketplace.entry.strict` cites the default and the refusal together. The value `true` is the default, so no scenario was added for it.
- `marketplace.behavior.repeated-plugin-name` counts the stricter refusal as a limit, because a user of such a catalog can install nothing from it here.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] ESLint was killed for memory in the commit hook**

- **Found during:** the commit of Task 1
- **Issue:** the ESLint cache of a new worktree is empty, and a full run beside the other work was killed twice.
- **Fix:** ESLint ran over parts of the tree, one after the other, into the same cache. The hook then passed whole. No hook was skipped in a commit, and no file changed.
- **Commit:** `abc1499`

**2. [Rule 1 - Bug] The row `marketplace.behavior.submodules-of-a-plugin` said too much**

- **Found during:** a last reading of the cited scenarios, after the commit of Task 2
- **Issue:** the sentence covered each plugin with its own repository. The cited scenario shows that a plugin with a `sha` gets no submodules, as in Claude Code.
- **Fix:** one more sentence in the row.
- **Commit:** `39f1de7`

`package-lock.json` differed from the base when the worktree started. It was restored for that one file, and no commit changes it.

## For the maintainer

- **Two decisions that the gate refuses as the reason of a limit.** D-SG-17 has a status that the gate does not know (an `http` catalog is refused). D-PL5-28, and APL-D1 behind it, do not say in the words of the gate that you made or confirmed them (plugins of a marketplace that took a refused name go on working). Both limits name PLDG-09 until then.
- **No requirement names these:** `marketplace.source.file.source` (`import` leaves a `file` marketplace out) and `marketplace.field.owner` (nobody sees who maintains a marketplace).
- **PMNF-01 and PMNF-04 are smaller than their rows say.** The description of an entry (part of E-08) and of a catalog (K-07) work today.
- **A source of `"."`** is a small gap with an easy fix. No requirement names it, so the limit names PLDG-07.
- **Proposed as not applicable:** a marketplace from npm, a marketplace on claude.ai, `$schema`, and the `metadata` of an entry.

## Wrong sentences

Not in `02-DOC-CLAIMS.md`:

| Place | Sentence | True |
| --- | --- | --- |
| `docs/output-catalog.md:3245` | A source of an unknown kind is "e.g. an SSH `git@...` URL", and `url` is "valid-but-unimplemented". The example below it shows `git@github.com:foo/bar.git` as refused | `marketplace add` takes a `git@host:path` address and an `https` git address. `ssh://`, `git://`, and an `http` catalog are refused (`features/marketplace/unsupported-source.feature`) |
| `.planning/research/FEATURES-CONTAINER.md:62` (K-07) | The description of a catalog is "Not read" | `marketplace info` shows it |

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check

- Files: the ledger, its page, the map, and this SUMMARY exist.
- Commits `abc1499`, `e9d5681`, and `39f1de7` are in the branch.
- `npm run check`, `check:merge`, and the whole behavioral suite were not run, as the brief says.

## Self-Check: PASSED
