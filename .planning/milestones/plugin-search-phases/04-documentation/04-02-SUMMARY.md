---
phase: 04-documentation
plan: 02
subsystem: docs
tags: [readme, changelog, live-uat, search]

requires:
  - phase: 03
    provides: the search command with its limit, status filters, and timing script
provides:
  - the search part of the plugin command reference in README.md and README.es.md
  - the search entry at the top of the Unreleased section of CHANGELOG.md
  - the search-timing.mjs row and section of test/live-uat/README.md
affects: [04-03]

actuals:
  tokens: 1425
  tasks: 3
  commits: 3
plan_head_before: 1e11477c5b52e5f74af86b88144f2b14392eb36d
plan_head_after: 360023293ce7660991f138ffaaad824edec55bca

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - README.md
    - README.es.md
    - CHANGELOG.md
    - test/live-uat/README.md

key-decisions:
  - "The README search part has three paragraphs, with the network sentence in its own paragraph after the second example block"
  - "The README says 'on your machine' (Spanish 'en tu máquina'), the word both READMEs already use"
  - "The CHANGELOG says a search shows 'up to 20' plugins, because fewer matches show fewer"

requirements-completed: [SDOC-01, SDOC-02, SDOC-03]

duration: 25min
completed: 2026-12-14
status: complete
---

# Phase 4 Plan 02: Search in the READMEs, the CHANGELOG, and the live UAT guide Summary

**Both READMEs document `/claude:plugin search` with four identical examples, the CHANGELOG records it under Unreleased with a `(#PR)` placeholder, and the live UAT guide lists `search-timing.mjs` with its run line, sandbox rule, and budgets.**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-14
- **Tasks:** 3
- **Files modified:** 4

## Accomplishments

- `README.md` and `README.es.md`: a part on `search` between the `list` filter block and the `info` paragraph, in one commit, with the same four example commands.
- `CHANGELOG.md`: the first entry under `## [Unreleased]`, one top line and four sub-bullets.
- `test/live-uat/README.md`: a fourth table row, "All four follow", and the section `## Search timing -- \`search-timing.mjs\`` before `## Stop contract checks`.

## Task Commits

1. **Task 1: The search part of the README, in English and Spanish** - `1052bffe` (docs(readme): document the search command)
2. **Task 2: The CHANGELOG entry for search** - `9d0df760` (docs: record the search command in the changelog)
3. **Task 3: The timing script in the live UAT guide** - `36002329` (docs: list the search timing script in the live UAT guide); the hook ran `npm run check:commit` and it passed.

## Final English README passage

```markdown
Search the plugins of every configured marketplace by name or description. A plugin matches when each term is in its name or in its description. To search for a phrase, put it in quotes. The best matches come first.

    /claude:plugin search review
    /claude:plugin search "code review"

To keep only the matches with a given status, use the status flags of `list`. A search shows up to 20 plugins. Use `--limit` to show a different number of plugins, and `--scope` to search one scope only.

    /claude:plugin search review --available
    /claude:plugin search review --limit 5 --scope project

A search does not use the network. It reads only the marketplaces that are already on your machine. It also finds an installed plugin that its marketplace no longer lists.
```

(The indented lines are fenced `text` blocks in the file.)

## Final CHANGELOG entry

```markdown
- New `/claude:plugin search <term>...` command lists the plugins whose name or description matches, from every configured marketplace. (#PR)

  - Every term must match, and quotes make a phrase one term.
  - The best matches come first, and a search shows up to 20 plugins unless `--limit <n>` sets another number.
  - `--installed`, `--available`, `--unavailable`, `--partial`, and `--remote` keep only the matches with that status, as in `list`.
  - A search uses no network, and it also finds installed plugins that their marketplace no longer lists.
```

## Changes to the drafts

README (English, and the same change in Spanish):

1. "Keep only the matches with a given status, with the same flags as `list`." became "To keep only the matches with a given status, use the status flags of `list`." Reason: simple-english rule 3 (condition before command), and the old sentence stacked two "with" phrases.
2. "It reads only the marketplaces that are already on your computer, and it also finds an installed plugin ..." became two sentences. Reason: one fact per sentence; the two facts are unrelated.
3. "your computer" became "your machine" ("tu equipo" became "tu máquina"). Reason: one word, one meaning; both READMEs already say "your machine" / "tu máquina" for git authentication.
4. The network sentences moved to a third paragraph after the second example block. Reason: simple-english rule 1 (one topic per paragraph); the second paragraph was about filters, the limit, and the scope.

Spanish: the second paragraph starts "Para conservar solo las coincidencias con un estado concreto, usa las opciones de estado de `list`." to match change 1. The rest of the Spanish draft is unchanged.

CHANGELOG: "a search shows 20 plugins unless" became "a search shows up to 20 plugins unless". Reason: a fact fix; a search with fewer matches shows fewer plugins.

## Facts checked against the code

- Every term in the name or the description, case ignored: `help search` text in `edge/handlers/plugin/help.ts` and the scenarios "Every term must match" and "A term matches the name or the description, with case ignored" in `features/plugin/search.feature`.
- Quoted phrase: `help search` text and the scenario "A quoted phrase is one term".
- Default limit 20: `DEFAULT_SEARCH_LIMIT` in `edge/flag-catalog.ts`.
- The flags in the examples (`--available`, `--limit <n>`, `--scope project`): `SEARCH_USAGE` in `edge/handlers/plugin/search.ts`.
- A plugin that its catalog dropped: the scenario "An installed plugin that its catalog dropped shows with not in manifest".
- No network: D-PS-03 and the scenarios that check that the git host receives no request (SRCH-07, NFR-5).

The live UAT section takes its facts from the header of `test/live-uat/search-timing.mjs` (lines 1-44), with two exceptions from the script body: the budget of each query (`LATER_QUERIES` and the `first` and `changed` rows, with the comment above `LATER_QUERIES`) and the lines printed above the table (`machineLines`: commit, CPU, memory, operating system, Node version). The script does not print the date, so the section tells the operator to keep the output with the date of the run.

## Decisions Made

- The README part has three paragraphs and two example blocks (four commands), with the network paragraph after the second block.
- "machine" over "computer", to match the existing README wording.
- The live UAT section shows the budgets in a table of state, query, and budget, and says that the budget applies to the median (the script compares the median with the budget).
- The live UAT intro says the script "loads the extension in Node and calls the registered handler", not "in one Node process", because the `first` state runs 20 child processes.

## Deviations from Plan

None in scope or files. The wording changes to the drafts are listed under "Changes to the drafts", as the plan asks.

## Verify Output

- Task 1: README.md count 4; README.es.md count 4; identical example lines 1; content check `README.md: 5`, `README.es.md: 5`; `SKIP=npm-check pre-commit run --files README.md README.es.md` exit 0.
- Task 2: first-entry check 1; `(#PR)` count 1; sub-bullet check 1; word-limit check 1; pre-commit exit 0.
- Task 3: run line count 1; heading count 1; table row count 1; "All four follow" 1; "All three follow" 0; `tmp/pi-uat/search-timing/agent` count 2; pre-commit: the first run reformatted the table (mdformat, exit 1), the second run exit 0.

## Open items

- The CHANGELOG entry ends with the placeholder `(#PR)`, because no pull request exists yet (P4-DC-01). The pull request step replaces it with the PR number.

## Known Stubs

None. The `(#PR)` placeholder is the decided open item above.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: README.md, README.es.md, CHANGELOG.md, test/live-uat/README.md
- FOUND: 1052bffe, 9d0df760, 36002329 (ancestors of HEAD)
