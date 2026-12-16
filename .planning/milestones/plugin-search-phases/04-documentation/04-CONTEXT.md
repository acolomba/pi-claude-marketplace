# Phase 4: Documentation - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

The documents describe `search` and its index as they stand after Phase 3: the output catalog, `README.md` and its translations, `CHANGELOG.md`, the decision rows of `.planning/PROJECT.md`, the NFR-5 text of `AGENTS.md`, and the codebase map under `.planning/codebase/`.

The command this phase documents:

```text
/claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

This phase changes no behavior. It changes source or test files only where a document gate needs them: the fixtures of the output catalog under `test/architecture/catalog-uat/fixtures/`, and their registration.

Out of this phase: the version bump and `package-lock.json` (the pull request step offers them), any change to what `search`, `list`, or `help` print, and the open items of `.planning/DUBIOUS-CHOICES.md`.

Requirements: SROW-05, SDOC-01, SDOC-02, SDOC-03.

</domain>

<decisions>
## Implementation Decisions

The run was autonomous. Each decision below that a reviewer may want to reverse has an entry in `.planning/DUBIOUS-CHOICES.md` (IDs `P4-DC-NN`).

### The output catalog (SROW-05)
- `docs/output-catalog.md` gains a section `## /claude:plugin search <term>...`, placed right after the `list` section, in the shape of the sections around it.
- It shows each output of `search`, byte for byte as the command prints it:
  - ranked rows from two marketplaces in one flat list, each row `plugin@marketplace`, with the statuses a search can show (installed, available, and a plugin that is installed but no longer in its catalog, `{not in manifest}`);
  - a row with its description line;
  - a search with no match: `Plugin search: nothing matched.`;
  - a catalog that cannot be read: the failed marketplace line after the rows, and the tally with its failure count;
  - a cut list: `Plugin search: 57 matched, 37 not shown`, and the same with a failed catalog;
  - a search with a status filter;
  - the usage errors: no term, a blank term, an unknown flag, `--limit` with no value, and `--limit` with an invalid value, each with the usage line;
  - `/claude:plugin help search`.
- Every example comes from the code, not from memory. The catalog's fixtures under `test/architecture/catalog-uat/fixtures/` gain a `plugin-search` fixture file, registered where the other fixture files are, so that the catalog tests compare each example block with the real output. The planner reads how `plugin-list.ts` and the catalog tests bind a section to its fixtures and follows that pattern exactly.
- The existing examples that show the help usage change with the code: the block near line 5518 reads `Usage: /claude:plugin help [marketplace|search]`, and any block that shows the top-level usage ends with `help [marketplace|search]`. Grep the whole file for `help [marketplace]`.
- The conventions part at the top of the catalog gains what is new for search and nothing else: the `plugin@marketplace` row form, and the `matched` and `not shown` parts of the tally line. The status token reference changes only if a search row shows a token the reference lacks.

### The READMEs (SDOC-01)
- `README.md` gains a short part on `search` beside the parts on `list` and `browse`: what a term matches (name or description, every term must match), a quoted phrase, the best match first, the five status filters, `--limit <n>` with the default of 20, `--scope`, and that it uses no network and also finds installed plugins that left their catalog.
- Two to four example commands, in the style of the `list` examples. The command reference table or list, if the README has one, gains `search`.
- `README.es.md` gets the same change in the same commit (the `readme` skill). Code blocks and command names stay identical; the prose is translated.
- The writing pass of the `readme` skill applies to every added passage.

### The CHANGELOG (SDOC-02)
- One entry under `## [Unreleased]`, at the top: a top line that stands on its own, then at most four sub-bullets (terms and phrases, ranking and the limit, the filters, no network). The `changelog` skill governs the wording and the 40-word limit.
- The pull request does not exist yet, so its number is unknown. The entry ends with the placeholder `(#PR)` (P4-DC-01). The pull request step replaces it. STATE.md and the phase summary name this open item.
- The same entry mentions nothing internal (the index library, the tests).

### The decision rows (SDOC-03)
- D-PS-01 (MiniSearch), D-PS-02 (`search` is a Pi-side addition), and D-PS-03 (`search` uses no network) exist in `.planning/PROJECT.md`. This phase reads each against the code as built and corrects any sentence that is no longer true. It does not reword a true row.
- New rows record the Phase 3 answers to the open questions of REQUIREMENTS.md (P4-DC-02):
  - D-PS-04: the default row limit is 20, `--limit <n>` sets another, and a cut list says `<m> matched, <n> not shown` (JSON `omitted`).
  - D-PS-05: with `--available`, `--unavailable`, `--partial`, or `--remote`, the search composes every match so that the count is exact; with no filter or `--installed` alone it composes only the rows it shows.
  - D-PS-06: the time budgets and the measurement (5,000 plugins, median of 20 runs; 150, 300, 500, and 1,500 ms), run by an operator and recorded, with no time gate in `npm run check`.
- Each new row says that the autonomous run made the decision and names its `P3-DC-NN` entry, so that the operator can reverse it.
- The planner checks whether the Phase 2 answers (the row grammar, the no-match wording, the report of an unreadable catalog, the order of equal matches) have rows. A missing one gets a row in the same style, numbered onward.
- The "Last updated" line of PROJECT.md gets a new line for this change.
- The NFR-5 constraint text of `AGENTS.md` names `search` beside `list`, with the same words as the constraint in PROJECT.md (D-PS-03).

### The codebase map (SDOC-03)
- `.planning/codebase/ARCHITECTURE.md`: the search command in the edge layer (handler, flag catalog, completions, `help search`), the search orchestrator and its two passes over the row source of `list`, `domain/search-match.ts`, the index store in the persistence layer and when it is rebuilt or dropped, the `/claude:plugin` subcommand list, and the NFR-5 note (search is network-free and outside the network seams).
- `.planning/codebase/STACK.md`: MiniSearch under the key dependencies, with what it does and what it does not do (it narrows the candidates; the project's own code matches and ranks).
- `.planning/codebase/STRUCTURE.md`, `TESTING.md`, `CONVENTIONS.md`, `INTEGRATIONS.md`, `CONCERNS.md`: read each, and change only what `search` makes untrue or incomplete. TESTING.md names the operator-run timing script. CONCERNS.md names the open item on a symlinked `cache/` directory (T-01-02) if the file lists such items.
- `test/live-uat/README.md` lists `search-timing.mjs`, with its run line and its sandbox rule.
- The analysis date line of a changed codebase file moves to the date of the change.

### Checks
- `docs/json-output.md`: read the `plugin-search` part and the Tally part once more against the code. Change only an untrue sentence.
- Markdown files are formatted by `mdformat` and checked by `markdownlint-cli2` in pre-commit, not by Prettier.
- The fixture files are build inputs, so the phase ends with a full `npm run check`.
- Each plan's verify step greps for the old text it replaces, with the count at HEAD and the expected count.

### Decided autonomously
- P4-DC-01: the CHANGELOG entry carries a placeholder for the pull request number.
- P4-DC-02: the Phase 3 answers become decision rows D-PS-04 to D-PS-06, marked as made by the autonomous run.
- P4-DC-03: no research step, and one wave: the plans change different files.

### Claude's Discretion
- The number of plans (three is the starting point: the output catalog with its fixtures; the READMEs, the CHANGELOG, and the live-uat README; the decision rows, AGENTS.md, and the codebase map).
- The exact wording of every passage, inside the `simple-english`, `humanizer`, `readme`, and `changelog` skills.
- The example data of the catalog section.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `docs/output-catalog.md` (5,788 lines): one `## /claude:plugin <verb>` section per command, each a list of `###` states with a fenced example. The `list` section starts near line 205.
- `test/architecture/catalog-uat/`: `catalog-parser.ts`, `catalog-contract.test.ts`, `catalog-wire.test.ts`, `fixture-maps.ts`, `fixture-types.ts`, `mock-pi.ts`, and `fixtures/` with one file per command (`plugin-list.ts`, `plugin-info.ts`, and so on). There is no `plugin-search.ts` yet.
- `orchestrators/plugin/search.ts` notifies through `notifySearchWithContext` with the kind `plugin-search`; `shared/notification-grammar.ts` renders the rows and the tally.
- `edge/handlers/plugin/search.ts` exports `SEARCH_USAGE`; `edge/handlers/plugin/help.ts` holds the `help search` text; `edge/flag-catalog.ts` holds `DEFAULT_SEARCH_LIMIT` and the flag descriptions.
- `features/plugin/search.feature` (42 scenarios) holds real outputs of every state, to copy example data from.
- `README.md` and `README.es.md`, 627 lines each; `list` examples near lines 61, 200, and 424 to 442.
- `.planning/PROJECT.md`: NFR-5 constraint near line 2114 (it names `search`), rows D-PS-01 to D-PS-03 near line 2818.

### Established Patterns
- A catalog example is the output byte for byte, and a fixture proves it.
- README changes go to every translation in the same commit.
- A CHANGELOG bullet is written for the reader and ends with the pull request number.
- A decision row carries its ID in bold, the milestone and phase, and the evidence.

### Integration Points
- `test/architecture/catalog-uat/fixture-maps.ts` registers fixture files.
- `test/architecture/json-output-docs.test.ts` and the catalog tests read the documents.
- `AGENTS.md` repeats the project constraints of PROJECT.md.

</code_context>

<specifics>
## Specific Ideas

- The measured numbers on 5,000 plugins belong in the decision row D-PS-06 and in the codebase map, not in the README. The README says only that a search uses the local files and no network.
- The README names the default limit as a number (20). The code reads it from one constant; the documents hold the number as text, so the catalog fixture for `help search` is the guard that the number stays true.

</specifics>

<deferred>
## Deferred Ideas

- A search of one marketplace (SRCH-F1), type-to-filter in `browse`, and an LLM tool for search stay out of scope, as the roadmap says.
- The open items for the operator: the symlinked `cache/` directory (T-01-02), the slow one-letter search with a status filter (P3-DC-22), and the `--limit` value rule (P3-DC-11).

</deferred>
