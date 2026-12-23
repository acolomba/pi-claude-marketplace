---
phase: 04-documentation
fixed_at: 2026-12-15T03:10:26Z
review_path: .planning/phases/04-documentation/04-REVIEW.md
iteration: 1
pass: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 4: Code Review Fix Report

**Fixed at:** 2026-12-15T03:10:26Z
**Source review:** .planning/phases/04-documentation/04-REVIEW.md
**Pass:** 1

**Summary:**

- Findings in scope: 10 (5 warning, 5 info)
- Fixed: 10
- Skipped: 0

**Where verification ran:** in the main checkout of the `features/plugin-search` worktree. No separate worktree was made. The full `npm run check` was not run. Each commit ran the focused checks below and the pre-commit hook (`npm run check:commit`), which passed for both commits.

I checked each finding against the code before I fixed it. All ten are correct.

## Fixed Issues

### WR-01: The fixture's copy of the `help search` lines can drift from the code with no failing test

**Files modified:** `extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts`, `test/architecture/catalog-uat/fixtures/plugin-search.ts`
**Commit:** 4b06a1a5 (`docs(catalog): show the search --scope errors and bind its examples`)

**What changed:** `help.ts` exports its existing `SEARCH_HELP` constant, unchanged, with a `fallow-ignore-next-line unused-export` marker in the form that `createGitProcess` uses. The fixture imports it and no longer has its own copy. I did not call the real handler from the fixture. Its `ctx` parameter has Pi's `ExtensionCommandContext` type, so the fixture would need a cast, and the `present` hook would still need the text. The export is the smaller change. The behavior of `help.ts` does not change.

**How verified:** I changed `Case does not matter.` to `Case does not count.` in `help.ts`. Then `catalog-contract.test.ts` failed with `byte-mismatch: /claude:plugin search <term>...::search-help`. I restored the word, and `git diff` showed only the export and its marker. `help.test.ts` passes (23 tests). `npx tsc --noEmit`, `npm run lint`, and `npm run fallow` exit 0. The cucumber run of `features/plugin/help.feature` and `features/plugin/search.feature` under the adapter profile passes (48 scenarios). The commit hook ran the direct coverage of `help.ts` and passed.

### WR-02: The status token reference contradicts the search section

**Files modified:** `docs/output-catalog.md`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** in the `(available)` row, the `list` text stays, and the row adds `search`, where every row carries the scope bracket. The `(remote)` row says "No scope bracket (SNM-11), except on a `search` row, which always carries it". The `(upgradable)` row reads "plugin-list and `search` surfaces only (advisory)". Each row links to [Search row shape]. The code agrees: `composeSearchMatchLines` always writes `[${mp.scope}]`, and `SEARCH_CONTEXT.rowPolicies` is `LIST_CONTEXT.rowPolicies`, which holds `upgradable` and `remote`.

**How verified:** the catalog tests pass. mdformat realigned the table.

### WR-03: The Usage errors section says the search section shows each search usage error, but it shows five of seven

**Files modified:** `docs/output-catalog.md`, `test/architecture/catalog-uat/fixtures/plugin-search.ts`, `test/architecture/catalog-uat/catalog-contract.test.ts`, `test/architecture/catalog-uat/catalog-parser.test.ts`, `test/architecture/catalog-uat/catalog-wire.test.ts`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** I chose to add the two states. The Usage errors section does not show the `--scope` errors for any command, so the other option had no place to point to.

- Two new states in the search section: `search-scope-no-value` (`--scope requires a value: "user" or "project".`) and `search-scope-invalid` (`Invalid --scope value: "team". Must be "user" or "project".`). Each has a `usageFixture` that renders through `notifyUsageError` with `SEARCH_USAGE`, as the other five do. The messages are those of `parseArgs` (`edge/args.ts`). `makeSearchHandler` runs `parseArgs` through `withParsedArgs` with `SEARCH_USAGE`.
- The note under `search-no-term` now says that `parseArgs` checks `--scope` first, and then the handler checks the rest.
- The Usage errors paragraph no longer lists `search` among the commands of the shared parser. It says that `parseArgs` prints the two `--scope` errors, that the search handler prints `Unknown flag`, the two `--limit` errors, and the no-term and blank-term errors, and that the search section shows all seven.
- The pins come from the test run: states 359 to 361 (contract, parser, and wire tests), presented sources 373 to 375, and bytes 67,931 to 68,324. The byte delta of 393 is the UTF-8 length of the two new blocks (190 and 203 bytes), which I computed on its own before the run. The module count (25) and the section count (26) do not change.

**How verified:** the catalog tests, `json-output-docs.test.ts`, and `partial-vocabulary-guard.test.ts` pass (246 tests).

### WR-04: TESTING.md misdescribes how the timing script runs

**Files modified:** `.planning/codebase/TESTING.md`
**Commit:** 676fa8e1 (`docs(planning): correct the search decision rows and timing script map`)

**What changed:** the line now says that `test/live-uat/search-timing.mjs` needs no live Pi, that it loads the extension in Node with a stand-in for Pi, and that its `first` state starts 20 child processes that each load the extension once. This matches `firstSearchChild` (`spawn` of the script with `--first-search-child`) and the 20-run loop of the `first` state.

**How verified:** I read the script. Pre-commit is clean.

### WR-05: The `FixtureBase` JSDoc names expectations that the interface no longer holds

**Files modified:** `test/architecture/catalog-uat/fixture-types.ts`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** the comment reads `/** The input every catalog fixture states. */`.

**How verified:** comment-only change. `npm run lint` exits 0.

### IN-01: The summary-line sentence is out of order and holds only for one failed catalog

**Files modified:** `docs/output-catalog.md`, `.planning/PROJECT.md`
**Commits:** 4b06a1a5 (catalog), 676fa8e1 (D-PS-09)

**What changed:** the Search row shape bullet now says: when a catalog failed, the output starts with the error summary line and a blank line, and the line is `A marketplace operation has failed.` for one failed catalog and `Some marketplace operations have failed.` for more than one. D-PS-09 quotes the line as an example and gives both forms with the host `Error:` label. `summaryPhrase` in `shared/notification-summary.ts` builds both strings: the article is `Some` and the verb is `have failed` when the count is not 1.

**How verified:** I read `buildSummaryLineForCascade` and `summaryPhrase`. Pre-commit is clean.

### IN-02: D-PS-08 leaves the summary line out of the failed-and-no-match output

**Files modified:** `.planning/PROJECT.md`
**Commit:** 676fa8e1 (same commit as WR-04)

**What changed:** D-PS-08 now says that when nothing matched and a catalog failed, the output is the error summary line, the failed row, and the tally, such as `Plugin search: 1 failure`, at error severity. The SRCH-08 case "a failed catalog with no match prints no no-match line" in `test/shared/notification-dispatch.test.ts` and the SRCH-09 case in `test/orchestrators/plugin/search.test.ts` show this output.

**How verified:** I read both tests. Pre-commit is clean.

### IN-03: D-PS-05 cites P3-DC-22 for a number that P3-DC-22 does not hold

**Files modified:** `.planning/PROJECT.md`
**Commit:** 676fa8e1 (same commit as WR-04)

**What changed:** the residual still names P3-DC-22 as the open item for the decision. The number now cites its record: "On 5,000 plugins at commit `497b6346`, its median was 14,547.5 ms in the second run of `.planning/phases/03-filters-limit-and-speed/03-MEASUREMENT.md`." That record holds the value in its "Later run on the reviewed code" table. I did not edit DUBIOUS-CHOICES.md.

**How verified:** I read `03-MEASUREMENT.md`. Pre-commit is clean.

### IN-04: The `search-cut` fixture types the limit as a literal, so the catalog prose about the default can go stale

**Files modified:** `test/architecture/catalog-uat/fixtures/plugin-search.ts`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** the cut fixtures build `DEFAULT_SEARCH_LIMIT` rows, and their `omitted` value is `LINT_MATCH_COUNT - DEFAULT_SEARCH_LIMIT`, with `LINT_MATCH_COUNT = 57`. So a change of the default changes both cut blocks, and the contract test fails against the catalog.

**How verified:** the catalog tests pass with the default of 20. I did not change the default to watch the test fail.

### IN-05: The section intro says every output ends with the tally line

**Files modified:** `docs/output-catalog.md`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** the intro reads "Every search result ends with the tally line, except the result for no match."

**How verified:** the catalog tests pass.

## Decisions made

- WR-01: I exported the constant and did not call the handler, for the reasons above.
- WR-03: I added the two states rather than pointing to the Usage errors section, which shows no `--scope` error. The two new fixtures use literal messages, as the five existing usage fixtures do.
- PROJECT.md gained a "Last updated" line for the corrections of D-PS-05, D-PS-08, and D-PS-09.
- The fixes are in two commits by file group: the catalog and its fixtures, then the planning files.

## Left open

- P2-DC-21 in `.planning/DUBIOUS-CHOICES.md` has the wording that IN-02 corrected in D-PS-08. This run may not edit that file.

---

_Fixed: 2026-12-15T03:10:26Z_
_Fixer: Claude (gsd-code-fixer)_
_Pass: 1_

## Pass 2 fixes

**Fixed at:** 2026-12-15T03:51:30Z
**Source:** the "Pass 2" section of 04-REVIEW.md (WR-06, WR-07, WR-08, IN-06, IN-07) and F-04-01 and F-04-02 of 04-SECURITY.md

**Summary:** 7 findings in scope, 7 fixed, 0 skipped. I checked each finding against the code before I fixed it, and all seven are correct.

**Where verification ran:** in the `features/plugin-search` worktree itself. No separate worktree was made. The full `npm run check` was not run. Every commit went through the pre-commit hook, and the hook passed each time. For the fixture commit (574fa9d7), it ran `npm run check:commit`, which passed.

After the last fix:

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/*.test.ts test/architecture/json-output-docs.test.ts test/architecture/partial-vocabulary-guard.test.ts`: 246 of 246 pass.
- `npx tsc --noEmit` and `npm run lint` exit 0. `npm run fallow` exits 0 (run after the `.ts` change).
- `npm run check:features` exits 0. `npm run --silent test:cucumber:profile -- --profile adapter features/plugin/search.feature`: 44 of 44 scenarios pass.

### WR-06: The rewritten Usage errors paragraph gives a false account of which code prints which error

**Commit:** a1ec59de
**Files modified:** `docs/output-catalog.md`
**Applied fix:** The paragraph now says what the code does. `help`, `import`, `bootstrap`, `browse`, `reload`, `pending`, `apply`, and `search` print `Unknown flag` through `rejectUnknownFlag`. The other commands check their flags in other code, such as the flag scan of `list` or `parseCommandArgs`. Every command prints `Too many arguments.` for a surplus argument, except `search`, which takes any number of terms, and `import`, `bootstrap`, `browse`, `reload`, and `marketplace help`, which print their own message. `parseArgs` throws the two `--scope` errors, and the handler prints them. `search` runs `parseArgs` through `withParsedArgs` first. The first sentence was also false before this phase: it left out most commands and said that the four commands that word their own message print `Too many arguments.`. The rewrite corrects that part too. The two `--scope` notes of the search section said that `parseArgs` "reports" the error, and they now say that it throws it.
**How verified:** I read `parseArgs`, `parseCommandArgs`, `withParsedArgs`, `withScopeOnlyArgs`, `rejectUnknownFlag`, `rejectArguments`, `extractLocalFlag`, the router's `marketplace help` case, and each plugin and marketplace handler. A grep found the `--scope` messages only in `edge/args.ts`. The catalog tests pass.

### WR-07: TESTING.md still says the live UAT drivers run against a live Pi

**Commit:** 77384107
**Files modified:** `.planning/codebase/TESTING.md`
**Applied fix:** The bullet now says that only `manifest-absence-canary.mjs` starts a live Pi, for its host smoke, and that the other drivers load the extension or the host workflow engine in a Node process. It names `engine-scratch.mjs` as the preconditions that the two workflow canaries share, because the `*.mjs` glob includes it. It points to `test/live-uat/README.md` for what each one needs.
**How verified:** I read the header of each `.mjs` file under `test/live-uat/`. Only `manifest-absence-canary.mjs` spawns the Pi CLI that `features/lib/pi-runtime.ts` resolves (its Flow C). `search-timing.mjs` spawns only `process.execPath` with its own script. The workflow canaries spawn nothing.

### WR-08: The two new `--scope` catalog blocks are literals that no test ties to `search`

**Commit:** 48e0b53f
**Files modified:** `features/plugin/search.feature`
**Applied fix:** As the dispatch directed, I added two rows to the usage-error outline of `search.feature`, `search review --scope` and `search review --scope team`, and renamed the outline to "A search with no usable term, limit, or scope reports a usage error". Each row checks the kind, the severity, the reload flag, the message, and the usage line. The message and the usage line are the lines of the catalog blocks `search-scope-no-value` and `search-scope-invalid`, byte for byte. I did not add the unit test rows or the `parseArgs`-derived fixture that the review suggested.
**How verified:** Red run: I made the search handler parse with a whitespace split in place of `parseArgs`, so that it skips the `--scope` check. The outline then failed in both new rows, with `Unknown flag: "--scope".` in place of `--scope requires a value: "user" or "project".` and of `Invalid --scope value: "team". Must be "user" or "project".` (8 scenarios, 5 passed, 3 failed; the third failure was the blank-term row, which the split also broke). I restored the file from a copy, and `git diff -- extensions/` was empty. Then the outline passed (8 of 8) and the whole file passed (44 of 44). `npm run check:features` exits 0.

### IN-06: The comment over the cut fixtures says a new default fails them against the catalog prose

**Commit:** 574fa9d7
**Files modified:** `test/architecture/catalog-uat/fixtures/plugin-search.ts`
**Applied fix:** The comment now says that a new default changes the rows and the tally of the cut blocks and fails them against the catalog blocks, and that no test reads the notes under those blocks, which name the default too.
**How verified:** `npx tsc --noEmit`, `npx eslint` and `npx prettier --check` on the file, and `npm run fallow` exit 0. The hook's `npm run check:commit` passed.

### IN-07: The token table names `search` on three of the ten statuses that a search row can have

**Commit:** a1ec59de
**Files modified:** `docs/output-catalog.md`
**Applied fix:** One paragraph above the table says that a `search` row can carry every token of a `list` plugin row except `(failed)`, and it names the nine. It says that a search row always carries the scope bracket, and that it is the exception where a row below says a token has no bracket or shows only on the plugin list. The `(available)`, `(remote)`, and `(upgradable)` rows are back to their text from before this phase, so all nine rows name only the other surfaces. Their `list` text is unchanged.
**How verified:** `SearchRow` is `Exclude<ListMsg, { status: "failed" }>` (`orchestrators/plugin/search.ts`), and `LIST_CONTEXT.rowPolicies` has the ten statuses. The catalog tests pass.

### F-04-01: CONCERNS.md names only one of the three ways T-01-02 reaches outside the scope

**Commit:** 77384107
**Files modified:** `.planning/codebase/CONCERNS.md`
**Applied fix:** The Impact bullet now names the writes of `refresh` after `marketplace add`, after a `marketplace update` that changed the catalog, and after the marketplace sync of plugin update when it replaced the checkout, and the delete of `drop` in `marketplace remove`. It says that `reset` runs `drop` only after its sweep removed the extension root, so it deletes nothing outside, and that each way reaches one file, `search/<marketplace>.json` under the link target. The Fix approach bullet says that starting the walk at the extension root covers all of them, and it names 04-SECURITY.md (F-04-01) as a source. The entry stays open.
**How verified:** `open` and `refresh` take the path through `targetOf`, which calls `searchIndexFile`, and `drop` calls `searchIndexFile` and then `rm` (`persistence/search-index-io.ts`). `searchIndexFile` starts its containment walk at `cacheDir` (`persistence/locations.ts`). The callers are `marketplace/add.ts:1406`, `marketplace/update.ts:1031` (in the changed-catalog branch), `plugin/update-flow.ts:385` (only when `kind === "replaced"`), `marketplace/remove.ts:1226`, and `reset/reset.ts:216` (in `dropCompletionCaches`, after the sweep).

### F-04-02: the timing guide states the sandbox rule without the case of a linked sandbox root

**Commit:** ca175f01
**Files modified:** `test/live-uat/README.md`
**Applied fix:** The sandbox section now says that the `agent` directory must not be a symbolic link. It also says that the check compares paths as text and does not test `tmp`, `tmp/pi-uat`, or `tmp/pi-uat/search-timing` for a link, that a link there sends the writes to its target, and that the `rm -rf` of the run line follows a link at `tmp` or `tmp/pi-uat`. It asks not to run the script then. The "writes only under" sentence now holds only when none of the three is a link.
**How verified:** `checkSandbox` in `test/live-uat/search-timing.mjs` compares `path.resolve(raw)` with `AGENT` as text, and `isDirectory` uses `lstatSync` only on `AGENT` (and, in a child, on the work directories).

### Pass 2: decisions and open items

- I fixed WR-08 with scenarios, as the dispatch directed, and not with the unit test rows that the review proposed. The order "`--scope` first" (for example `search review --bogus --scope team`) stays unpinned, because the dispatch asked for two scenarios.
- `04-CONTEXT.md` says that `search.feature` holds 42 scenarios, and `02-VALIDATION.md` says 22 at an earlier commit. Both are records of their time, so I left them. No test states the count.
- The header comment of `edge/handlers/plugin/search.ts` still leaves out the `--scope` step. This phase changes no behavior, and the dispatch did not name the file.

_Fixed (pass 2): 2026-12-15T03:51:30Z_
_Fixer: Claude (gsd-code-fixer)_

## Pass 3 fixes

The third review pass confirmed six of the seven items of pass 2 and left WR-08 (in part), WR-09, and IN-08. Pass 3 was the last review pass, so the orchestrator fixed these three itself and no further pass reviewed them.

### WR-08 (carried): the "`--scope` first" order is stated in the catalog, and no test pinned it

**Commit:** c2b2ff85
**Files modified:** `features/plugin/search.feature`
**Applied fix:** The usage-error outline has one more row, `search review --bad --scope team`, which expects `Invalid --scope value: "team". Must be "user" or "project".`. The feature now holds 45 scenarios.
**How verified:** Red run: the search handler was changed for one run to refuse `--bad` before `parseArgs` ran. `features/plugin/search.feature` under the adapter profile then gave 44 passed and 1 failed, the new row. The handler was restored from a copy (`git diff` on the file is empty), and the same run gave 45 passed. `npm run check:features` exits 0.

### WR-09: the CONCERNS.md entry named only some of the commands that reach the index file through the link

**Commit:** 9a3ceaba
**Files modified:** `.planning/codebase/CONCERNS.md`
**Applied fix:** The Impact bullet now names the three shared steps that write (the settle step of every marketplace add, a marketplace update that changed the catalog, the marketplace sync of plugin update when it replaced the checkout) and the one that deletes (the cleanup step of every marketplace removal). It says that every command that runs a step reaches the file, and names `apply`, a load with `autoapply` on, `import`, `bootstrap`, an `install` across scopes, and the background autoupdate pass. The list of direct callers now includes `orchestrators/reset/reset.ts`.
**How verified:** The call sites are the ones the review cites: `add.ts:1406`, `update.ts:1031`, `update-flow.ts:385`, `remove.ts:1226`, `reset.ts:216` (a grep of `searchIndexStore.refresh` and `.drop` gives exactly these five). The commands that run the shared steps are taken from the review's evidence and were not traced again.

### IN-08: TESTING.md called `engine-scratch.mjs` a driver that no import graph picks up

**Commit:** 9a3ceaba
**Files modified:** `.planning/codebase/TESTING.md`
**Applied fix:** The sentence now says that `engine-scratch.mjs` is not a driver, that the two workflow canaries import it, and that no module outside `test/live-uat/` imports a driver.
**How verified:** `grep -rl engine-scratch test/live-uat` gives the two workflow canaries and the file itself. Outside `test/live-uat/`, the only mention of the folder is a comment in `features/lib/pi-runtime.ts`.

_Fixed (pass 3): 2026-12-14, by the orchestrator_
