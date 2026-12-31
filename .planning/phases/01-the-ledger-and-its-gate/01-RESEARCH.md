# Phase 1: The Ledger and Its Gate - Research

**Researched:** 2026-12-26
**Domain:** Repository tooling: a JSON ledger, a Node gate script, generated Markdown pages, and their wiring
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

#### Decision index

- **D-CPL1-01:** The seven states of a row, and what each one needs.
- **D-CPL1-02:** `not-applicable` is a state of its own and needs a decision that the maintainer approved.
- **D-CPL1-03:** The gate trusts a decision only when its status says that the maintainer or the user made or confirmed it.
- **D-CPL1-04:** An `open` row names a requirement that REQUIREMENTS.md holds and that is not checked off.
- **D-CPL1-05:** A `shipped` row cites a scenario whose text holds the name of the capability.
- **D-CPL1-06:** Files, ids, and the rendered pages.
- **D-CPL1-07:** Where the gate runs.
- **D-CPL1-08:** Each gap row of this phase is read a second time before it enters the ledger.

#### The states (D-CPL1-01)

One closed shape for each state, and a row with a field that its state does not have is refused.

| State | Needs |
| --- | --- |
| `shipped` | one or more `scenarios` |
| `shipped-with-limit` | `scenarios`, and one or more `limits`; each limit has its text and one reason: a `gap`, a `decision`, or a `requirement` that will close it |
| `declined` | the `decision` of the maintainer |
| `deferred` | the `decision` of the maintainer (D-CPL-03 already asks for this state). It never counts as closed on a page |
| `gap` | one or more `gaps`, each with `package`, `version`, `missing` (the API that does not exist), and `read` (the file that was read) |
| `not-applicable` | a `decision`, and `why` in one sentence |
| `open` | the `requirement` that will close it |

- Every row also has `id`, `capability` (one sentence), `claudeCode` (the version at which the behavior was read), and `source` (a docs URL, `sdk.d.ts#<type>`, or `binary:<string>`). Every row can have a `note`.
- One state `gap` with a list replaces `gap-pi` and `gap-companion` of the research. `Elicitation` needs two gaps, one for pi-mcp-adapter and one for Pi, and a state name that repeats the package could contradict it. `package` takes only Pi and the three companions.
- A gap `version` below the floor that `package.json` declares in `peerDependencies` is refused, so a raised floor forces a new look.
- A project rule is never a gap (REQUIREMENTS.md).

#### Not applicable (D-CPL1-02)

- D-CPL-01 names three outcomes, and this is a fourth one. It stays apart from `declined`, because "has no meaning here" and "we chose not to" are different answers.
- The maintainer did not answer whether the state may exist. So the schema has it, and no row uses it until the maintainer approves the decision that it names. Until then such a row is `open` and names requirement PLDG-09, which this phase adds and which stays open until the maintainer's review.
- None of the 35 events needs this state.

#### Decisions as evidence (D-CPL1-03)

- The gate reads the rows under `## Key Decisions` of `.planning/PROJECT.md`: the IDs in the first cell and the status in the last cell. It understands a first cell with several IDs (`D-PG7-01/02/03`, `D-12-01..03`).
- It fails closed. It accepts a status only when the text says that the maintainer or the user decided, reviewed, or confirmed it, or when it is one of the plain old forms (`✓ Good`, `Locked`) with no word about an agent. It refuses "pending", "has not confirmed", "settled autonomously" or "autonomous decision" without a confirmation, "Superseded", and "Reversed". It refuses a wording that it does not know, and names it.
- The row "Two scopes only" gets its ID SC-1.

#### Open rows (D-CPL1-04)

- PLDG-02 asks that the requirement exists. This phase asks more: a requirement that is checked off (`- [x]`) cannot carry an open row. That is how parity-gaps closed 42 of 42 requirements with gaps left.
- With `--closed`, the gate refuses every `open` row and every limit with a `requirement`. The milestone audit uses this form.

#### The name check (D-CPL1-05)

- For at least one cited scenario of a `shipped` or `shipped-with-limit` row, the title, the steps, the tables, or the doc strings hold the last part of the id, or the same words split and in lower case (`async rewake` for `asyncRewake`).
- It catches a wrong citation. It does not prove a right one, and the script says so in its header.

#### Files, ids, and pages (D-CPL1-06)

- `parity/hook-events.json` is the source. Prettier formats it. Rows are sorted by id, and the gate checks the order. No count and no date stands in the data.
- The id is Claude Code's own name: `hook.event.PreToolUse`. One row for each event. A part of an event that has another state, such as a load reason of `InstructionsLoaded`, gets a row of its own in Phase 2, and the event's row says so in its `note`.
- `docs/parity/hook-events.md` is rendered from it, and `docs/parity/README.md` is a rendered index: what the states mean, and the number of rows in each state for each area. Each page says that it is generated and names the command.
- A page uses plain words for the states: Works; Works, with a limit; Not built yet; Deferred; Declined; Not possible today; Not applicable.
- The renderer writes what the pre-commit fixers leave alone, or the fixers skip `docs/parity/`.

#### Where the gate runs (D-CPL1-07)

- `check:parity` joins `check:static`, so it runs in the commit hook, in `check:merge`, in `npm run check`, and in CI. `parity:render` writes the pages. The gate uses no network.
- `parity/**` and `docs/parity/**` join the build inputs of `ci.yml` and the `files` of the `npm-check` hook. `parity/` joins the Prettier globs.
- `.planning/PROJECT.md` and `.planning/REQUIREMENTS.md` do not join the build inputs, because every planning commit would then run the commit check. A small pre-commit hook runs only `check:parity` when a commit changes one of these two files. The Lint workflow skips it, because it has no npm packages there.
- The gate compares the ledger with the tables of the code in both directions: `ADMITTED_EVENT_NAMES` (an event is shipped if and only if it stands there) and `CLAUDE_HOOK_EVENTS` (the same 35 names). It reads them from the syntax tree, so no constant is exported for a script. A table that is gone or empty is a failure.
- Each reader has a floor (scenarios, decisions, requirements, code tables), so a broken reader cannot pass.
- No planted bad row and no test for one is committed (project rule). The plan that builds the gate tries each rule with planted rows in a scratch copy and writes the output into its SUMMARY.

#### The gap rows (D-CPL1-08)

- The research marks seven events as gaps: `PermissionDenied`, `TeammateIdle`, `CwdChanged`, `DirectoryAdded`, `WorktreeRemove`, `Elicitation`, and `ElicitationResult`. It also marks a part of `InstructionsLoaded` and a part of `WorktreeCreate`. Wrong gap claims are the reason for this milestone. So a second reader looks for a route in Pi and the companions for each one, before the row is written. A row with a route becomes `open`, and gets a requirement. The result stands in `01-GAP-REVIEW.md`.


### Claude's Discretion

- The split of the script into modules, the texts of the findings, and the layout of the page tables.


### Deferred Ideas (OUT OF SCOPE)

- The state columns of the hand-written pages leave in Phase 24 (PLDG-05).
- The rule in AGENTS.md that a parity milestone is audited against the ledger: Phase 24 (PLDG-08).

</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PLDG-01 | A maintainer can read one ledger that has a row for each Claude Code plugin capability. A row holds a stable id (Claude Code's own name where it has one), one state, the evidence for the state, and the Claude Code version that was checked. | This phase covers the 35 hook events. "The 35 rows" gives the state and the evidence of each row. "Code Examples" gives the row shapes. The page form is in "The generated pages" |
| PLDG-02 | `npm run check` fails on a ledger row with no valid state, a shipped row whose scenario does not exist, a decision ID that PROJECT.md does not hold or that waits for review, a gap without the missing API, package and version, and a row that a table in the code contradicts. | "The evidence readers" gives the four readers with measured results. "Wiring" gives each edit. "The trials" gives one planted row for each rule, with the output |
</phase_requirements>

## Summary

I built the whole phase as a prototype in a scratch clone: five scripts (871 lines), a ledger with 35 rows, two pages, and the wiring. The gate passes on the real files in 0.8 seconds. 50 planted faults each fail it, and so does `--closed` on the open rows. Each finding on a row names the row and the reason. ESLint, Fallow (all four runs), `fallow audit` against the base, and Prettier pass on the prototype. So the design of CONTEXT.md works, with five corrections.

The corrections matter most in the decision reader. D-CPL1-03 says that the status stands in the last cell. For 87 rows that is not enough: the last cell says only `-- Locked` or `✓ Good`, and the first cell says "settled autonomously" (84 rows) or names an agent in other words (3 rows). A reader of the last cell alone would accept all 87.

The second one is `mdformat`. It rewrites every compact table that the renderer writes. So `docs/parity/` must leave `mdformat` and `markdownlint-cli2`. No other hook changes the files.

**Primary recommendation:** Take the prototype as the starting point, write the 35 rows by hand from the table below and `01-GAP-REVIEW.md`, land the scripts with their `package.json` entries in one commit, and join `check:static` in a later commit.

The prototype stands in `/tmp/claude-0/s/516178347256/scratchpad/phase1-research/clone/` (branch HEAD against `b7812ea`). The folder is temporary. The parts that took work to get right are copied below.

### What in CONTEXT.md does not work as written

| Decision | As written | What works |
| --- | --- | --- |
| D-CPL1-03 | "the status in the last cell" | Read the last cell first. When it says nothing about an author, read the parenthesis after the IDs in the first cell too. The last cell wins when it names an approval (D-RG9-01, D-RG12-01) |
| D-CPL1-03 | an ID stands in one row | Five IDs stand in two rows. The gate refuses them and names both lines |
| D-CPL1-05 | the scenario "holds" the name | `Stop` stands inside `StopFailure` and `SubagentStop`. Match whole words: 103 scenarios instead of 191 hold `Stop`, and all cited scenarios still pass |
| D-CPL1-06 | the renderer writes what the fixers leave alone, or they skip the folder | `mdformat` pads each table, and `markdownlint-cli2` refuses `<br>`. Exclude `docs/parity/` from both |
| D-CPL1-07 | each reader has a floor, requirements included | `.planning/REQUIREMENTS.md` does not exist between milestones. The floor holds only when the file exists. Without the file, each row that names a requirement fails |

## Architectural Responsibility Map

The usual tiers (browser, server, database) do not apply. These are the owners in this repository.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| The rows | Data file under `parity/` | -- | One source, formatted by Prettier |
| Row shapes and loading | `scripts/parity-ledger.mjs` | -- | The gate and the renderer both need it |
| Proof of a citation | `scripts/parity-evidence.mjs` | the files it reads | One module for each kind of foreign file would be four small modules; one stays under 300 lines |
| Rules and findings | `scripts/check-parity-ledger.mjs` | -- | The gate, one entry in `package.json` |
| Pages | `scripts/parity-pages.mjs` | `scripts/render-parity-ledger.mjs` | The gate renders in memory and compares. The render script writes |
| When it runs | `package.json`, `ci.yml`, `.pre-commit-config.yaml` | `lint.yml` (skips it) | D-CPL1-07 |

Nothing under `extensions/` changes. No constant is exported for the gate.

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `typebox` | 1.4.8 installed | Closed row shapes, `typebox/compile` | Already the schema library of the project |
| `typescript` | 6.0.3 installed | Reads the code tables from the syntax tree | `scripts/check-corresponding-tests.mjs` does the same |
| `@cucumber/gherkin`, `@cucumber/messages` | 42.0.1 (gherkin) | Parses the feature files | The parser of `@cucumber/cucumber` 13.3.0 |
| `node:util` `parseArgs` | Node 24 | `--root` and `--closed` | Built in |

Installed versions: `[VERIFIED: node_modules/*/package.json, package-lock.json:668]`, printed this session.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| The gherkin parser | `runCucumber` with `dryRun` | 4.8 seconds instead of 0.4, measured |
| Loading gherkin through cucumber's own `require` | A direct `import "@cucumber/gherkin"` | The package is transitive. A direct import works only while npm hoists it |
| A new reader | Exports from `check-features.mjs` | That script runs its check on import (top-level `await main()`), so nothing can be imported from it. The new code makes no clone that `fallow dupes` reports |

**Installation:** none.

## Package Legitimacy Audit

This phase installs no package. The section does not apply.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
parity/*.json ──► load + shape of each row ──┬──► rules ──► findings ──► stderr, exit 1
                                             │      ▲
features/**/*.feature ──► scenarios ─────────┼──────┤
.planning/PROJECT.md ───► decisions ─────────┼──────┤
.planning/REQUIREMENTS.md ► requirements ────┼──────┤
package.json ───────────► version floors ────┼──────┤
hook-events.ts, claude-hook-events.ts ► tables ─────┘
                                             │
                                             ▼ (only when no row has a finding)
                              render in memory ──► compare with docs/parity/*.md

npm run parity:render:  parity/*.json ──► render ──► write docs/parity/*.md
```

### Recommended Project Structure

```text
parity/hook-events.json            # { "title": "Hook events", "rows": [...] }
docs/parity/README.md              # generated index
docs/parity/hook-events.md         # generated page
scripts/check-parity-ledger.mjs    # the gate: rules, findings, --root, --closed (263 lines)
scripts/parity-evidence.mjs        # readers: scenarios, decisions, requirements, code tables (293)
scripts/parity-ledger.mjs          # row shapes, loader, words for a shape error (185)
scripts/parity-pages.mjs           # page texts, no I/O (109)
scripts/render-parity-ledger.mjs   # writes the pages (21)
```

### Pattern 1: The gate form

Collect every finding, print one line for each to stderr, then `Parity gate failed with N finding(s).`, and set `process.exitCode = 1`. Print a success line only with `CI` set. A broken reader throws, and `main` prints only the message. Use `process.stderr.write`: ESLint warns on `console.error` in `scripts/`, and a warning fails `npm run lint` (seen in the prototype).

### Pattern 2: State first, then the shape of that state

Do not use one union schema. `typebox` reports an `anyOf` failure as one line for each branch, so a missing field gives seven times the noise. Look up `row.state` by hand, then check the row with the one closed shape of that state. The errors then name exactly one missing or extra field.

`typebox` reports each extra field twice, once with the keyword `boolean`. Drop those.

### Pattern 3: Evidence only for a well-formed row

A row with a wrong shape gets its shape findings and nothing else. The pages are compared only when no row has a finding, because a broken row cannot be rendered.

### Anti-Patterns to Avoid

- **A substring test on a decision's status.** "accepted without maintainer review" holds "maintainer review", and evidence text of D-SG-06 holds "user decision". Match an anchored form and a clause with a date.
- **A markdown-aware splitter for the decision table.** Code spans in the rows have unbalanced backticks. A splitter that respects them read 46 rows as two cells. GitHub also splits at each pipe that has no backslash.
- **Counts or dates in the data or in comments.** D-CPL1-06 and the comment rules.
- **A committed test or fixture with a bad row.** Project rule. Use the trials.

## The evidence readers

All numbers are from the real tree at `b7812ea`.

### Decisions (D-CPL1-03)

`## Key Decisions` holds 819 data rows; 796 start with an ID. They give 929 IDs, and 930 after the SC-1 edit. There is a second table header inside the section, so the reader must not stop at the first table. Read time: 21 ms.

How the 930 IDs classify:

| Class | IDs | Examples |
| --- | --- | --- |
| accepted | 628 | D-CPL-01 to D-CPL-05, SC-1, D-RG9-01, D-RG12-01, D-CPR-02 |
| made by an agent, nobody confirmed it | 108 | D-CF1-01, D-NBC-02, D-PS-04 |
| waits for the maintainer's review | 72 | D-RG1-01, D-RG5-02, D-RG17-05 |
| status that the gate does not know, or no status | 69 | D-SG-01 to D-SG-40, D-BND-01, D-ALM-01, D-08-01, D-09-01 |
| superseded, reversed, or deferred | 46 | D-21, D-BG-806 |
| superseded or reversed in part | 2 | GV-01, D-BG-801 |
| stands in two rows | 5 | D-04-02, D-05-01, D-08-02, D-PL8-07, D-PL9-08 |

I checked D-CPL-01 to 05, D-RG9-01, D-RG12-01, D-CPR-02, D-PG6-11, and D-RG-02 against their rows by hand. All are right.

Three limits that the script header must state, or the plan must accept:

1. A plain `✓ Good` or `-- Locked` with no word about an author in either cell counts as approved. That is what D-CPL1-03 asks for. 286 rows are of this kind.
2. When a later decision replaced one and its own row does not say so, the gate accepts it. Known cases: D-CF1-09 and D-PG1-15. A second pass over "supersedes X" adds nothing for the exact form, and gives false hits for a loose one.
3. D-SG-01 to D-SG-40 have a list of evidence in place of a status, so no row can cite them. Phase 1 cites none. Phase 2 may need a status there, which only the maintainer can give.

Decisions that Phase 1 cites: D-CPL-03 for `TaskCreated` and `TaskCompleted`. It is accepted (`.planning/PROJECT.md:3238`).

**SC-1.** The row is `.planning/PROJECT.md:2427`: "| Two scopes only (`user`, `project`); no Claude `local` scope". Put the ID at the start of the first cell: `| SC-1: Two scopes only (...`. An ID at the end of the text is not read. `.planning/` is outside `mdformat`, so the padding does not matter. Tried: the reader finds SC-1 and accepts it.

### Requirements (D-CPL1-04)

The form is `- [ ] **PLDG-01**: ...` `[VERIFIED: .planning/REQUIREMENTS.md:29-60]`, quoted from line 29: "- [ ] **PLDG-01**: A maintainer can read one ledger". GSD checks it off with a lower-case `[x]`. The reader finds 100 requirements and no other checkbox line.

`gsd-complete-milestone` archives the file and removes it. Then:

- With no `open` row and no limit with a `requirement`, the gate needs no file and passes.
- With such a row left, each one fails: "names the requirement PHEV-05, which .planning/REQUIREMENTS.md does not hold".
- When the file exists and the reader finds nothing in it, the reader fails.

When a later phase checks off PHEV-01 and the row is still `open`, the commit that changes REQUIREMENTS.md fails in the small hook. That is the purpose.

### Scenarios (D-CPL1-05)

2,896 scenarios in 227 files; 0.4 seconds. No title occurs twice in one file. One title holds `::` ("A git-subdir source whose url is an ext:: command is refused before git runs"), so split a citation at the first ` :: ` only. Outlines keep their placeholder in the title: `An error turn of type <error type> runs ...`. Scenarios under a `Rule` count. The text for the name check also holds the steps of each `Background` that the scenario runs.

### Code tables (D-CPL1-07)

Both declarations are plain lists under a wrapper:

- `[VERIFIED: extensions/pi-claude-marketplace/domain/components/hook-events.ts:54-70]`: `const ADMITTED_EVENT_NAMES = [ "SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "PostToolUseFailure", "PreCompact", "PostCompact", "SessionEnd", "Stop", "StopFailure", "UserPromptExpansion", "PostModelSwitch", "SubagentStart", "SubagentStop", "Notification", ] as const satisfies readonly ClaudeHookEvent[];`
- `[VERIFIED: extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts:9-45]`: `const CLAUDE_HOOK_EVENTS: ReadonlySet<string> = new Set([ "SessionStart", "Setup", ... "SessionEnd", ]);`

The reader finds 15 and 35 names, and each of the 15 is one of the 35. It takes off `as`, `satisfies`, `new Set(...)`, and `Object.freeze(...)`, and then accepts only a list of string literals. It fails when the constant is renamed, moved into a function, empty, spread, or computed. I tried each one.

Tables that Phase 2 will need, with the same reader: `RUNNABLE_HANDLER_TYPES` (5), `UNSUPPORTED_COMPONENT_KINDS` (9), `SUPPORTED_SOURCE_FIELDS` (11), and `TOP_LEVEL_SUBCOMMANDS` (23) work today. `UNHONORED_FIELDS` is an object with a list for each kind and needs another reader. Do not design that now.

The comment of `claude-hook-events.ts` (lines 3-4) says "The table holds the names of Claude Code 2.1.348". The ledger says 2.1.358. The names are the same: the hooks page of today has a heading for each of the 35 and for no other event `[CITED: code.claude.com/docs/en/hooks.md]`.

## The 35 rows

`claudeCode` is `2.1.358` for each row. `source` is `https://code.claude.com/docs/en/hooks#<name in lower case>`: each of the 35 names has its own heading on that page `[CITED: code.claude.com/docs/en/hooks.md]`.

### Shipped: 14, and one with a limit

I ran the cited scenarios under the `adapter` profile: 37 of 37 runs passed (an outline runs once for each row of its examples). In each cited body, a hook of the event runs in a real Pi, and the scenario checks the run, its effect, or both. Install-only scenarios are left out: the scenario that the research cites for `Notification` (line 10) only installs.

| Event | Scenario 1 | Scenario 2 |
| --- | --- | --- |


`Notification` is `shipped-with-limit`. Limit: only the type `idle_prompt` runs a hook. Reason: `requirement` PHEV-12. D-RG9-01 is an accepted decision too, but PHEV-12 will close the limit, so the requirement is the true reason. A limit takes one reason.

### Open: 11

| Event | Requirement |
| --- | --- |
| `PostToolBatch` | PHEV-01 |
| `PermissionRequest` | PHEV-02 |
| `InstructionsLoaded` | PHEV-03 |
| `FileChanged` | PHEV-04 |
| `ConfigChange` | PHEV-05 |
| `PreModelSwitch` | PHEV-06 |
| `PreSkillShellCommand` | PHEV-07 |
| `MessageDisplay` | PHEV-08 |
| `Interrupt` | PHEV-09 |
| `Setup` | PHEV-10 |
| `WorktreeCreate` | PHEV-11 |

`InstructionsLoaded` and `WorktreeCreate` each have a part that is a gap (EV-24, EV-30). Say it in the row's `note`; the part gets its own row in Phase 2 (D-CPL1-06).

### Deferred: 2

`TaskCreated` and `TaskCompleted`, by D-CPL-03.

### Gaps: 7, until 01-GAP-REVIEW.md says otherwise

`PermissionDenied`, `TeammateIdle`, `CwdChanged`, `DirectoryAdded`, `WorktreeRemove`, `Elicitation`, `ElicitationResult`. I did not check them; another agent does. `01-GAP-REVIEW.md` did not exist when I wrote this. A row that becomes `open` needs a requirement in REQUIREMENTS.md and a phase in ROADMAP.md first, or the gate refuses it.

A gap that rests on two packages needs one entry for each. `Elicitation` and `ElicitationResult` need pi-mcp-adapter and Pi.

The floors in `package.json` `[VERIFIED: package.json:64-71]`: `"@earendil-works/pi-coding-agent": ">=1.11.0"`, `"@quintinshaw/pi-dynamic-workflows": ">=3.15.0"`, `"pi-mcp-adapter": ">=7.0.1"`, `"pi-subagents": ">=0.91.0"`.

## The generated pages

The prototype page has a section for each state, in this order: Not built yet; Works, with a limit; Not possible today; Deferred; Declined; Not applicable; Works. An empty state has no section. Each section has one sentence on its meaning and a table with the columns Id, Capability, Evidence, Claude Code. So a reader sees first what does not work, and why. The index has the state words with their meaning, and the number of rows in each state for each area.

Rules for the text:

- Escape `\`, `` ` ``, `*`, `_`, `[`, `]`, `<`, and `|` in a scenario title. 39 titles hold a placeholder such as `<event>`, which GitHub would drop as HTML.
- In the maintainer's own texts (`capability`, `note`, limits, gaps) escape only `|`, so that code spans work.
- Link a scenario to its file: `../../features/hook/session.feature`.

### What the pre-commit hooks do to the files

I ran the real hooks on the rendered files in the clone.

| Hook | `parity/hook-events.json` | `docs/parity/*.md` |
| --- | --- | --- |
| `mdformat` | -- | **changes them**: it pads every table and takes back needless `\_` escapes |
| `markdownlint-cli2` | -- | **fails**: MD033, 17 times, for `<br>` between two scenarios |
| `prettier` | passes, unchanged, when `parity` is in its `files` | not matched |
| `check-added-large-files` (64 KB) | 17 KB | 10 KB (15 KB with padding) |
| `check-json`, `end-of-file-fixer`, `trailing-whitespace`, `fix-smartquotes`, `fix-unicode-dashes`, `fix-ligatures`, `fix-spaces`, `check-vcs-permalinks`, `forbid-bidi-controls` | pass, unchanged | pass, unchanged |

With `docs/parity/` excluded from the first two, all pass. Padding in the renderer is the worse choice: one longer cell would then change every line of its table, and the page would depend on `mdformat`'s width rules.

The dash and quote fixers do run on `parity/*.json`. When a text has a long dash, the fixer changes the JSON, and the page is then out of date. The gate says so.

A row takes about 484 bytes, so one JSON file holds about 135 rows below the 64 KB limit. Phase 2 must split the hook input rows (about 150).

## Wiring

These are the exact edits of the prototype. `[VERIFIED: package.json:94-128]`, `[VERIFIED: .github/workflows/ci.yml:14-38]`, `[VERIFIED: .github/workflows/lint.yml:46]`, `[VERIFIED: .pre-commit-config.yaml:75-112]` hold the lines before the edit.

```diff
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
+      - "parity/**"
+      - "docs/parity/**"
--- a/.github/workflows/lint.yml
+++ b/.github/workflows/lint.yml
-          SKIP: prettier,npm-check
+          SKIP: prettier,npm-check,parity
--- a/.pre-commit-config.yaml
+++ b/.pre-commit-config.yaml
-        exclude: ^(test/fixtures/|test/bridges/_fixtures/|\.planning/)
+        exclude: ^(test/fixtures/|test/bridges/_fixtures/|docs/parity/|\.planning/)
-        exclude: ^(test/fixtures/|test/bridges/_fixtures/|\.planning/)
+        exclude: ^(test/fixtures/|test/bridges/_fixtures/|docs/parity/|\.planning/)
-        files: '^((extensions|features|rule-packs|test)/.*\.(js|json|ts)|cucumber\.json|scripts/.*\.mjs|\.fallowrc\.json|\.prettierrc\.json|eslint\.config\.js|package(-lock)?\.json|tsconfig\.json)$'
+        files: '^((extensions|features|parity|rule-packs|test)/.*\.(js|json|ts)|cucumber\.json|scripts/.*\.mjs|\.fallowrc\.json|\.prettierrc\.json|eslint\.config\.js|package(-lock)?\.json|tsconfig\.json)$'
-        files: '^(\.editorconfig|\.fallowrc\.json|\.gitattributes|\.gitignore|\.prettierignore|\.prettierrc\.json|eslint\.config\.js|package-lock\.json|package\.json|sonar-project\.properties|tsconfig\.json|cucumber\.json|(extensions|features|rule-packs|test|\.github/workflows)/.*|scripts/.*\.mjs|docs/(output-catalog|json-output)\.md)$'
+        files: '^(\.editorconfig|\.fallowrc\.json|\.gitattributes|\.gitignore|\.prettierignore|\.prettierrc\.json|eslint\.config\.js|package-lock\.json|package\.json|sonar-project\.properties|tsconfig\.json|cucumber\.json|(extensions|features|parity|rule-packs|test|\.github/workflows|docs/parity)/.*|scripts/.*\.mjs|docs/(output-catalog|json-output)\.md)$'
+      - id: parity
+        name: npm run check:parity
+        entry: npm run check:parity
+        language: system
+        pass_filenames: false
+        files: '^\.planning/(PROJECT|REQUIREMENTS)\.md$'
--- a/package.json
+++ b/package.json
-    "check:static": "node scripts/run-parallel.mjs typecheck lint lint:workflows fallow format:check test:corresponding check:features",
+    "check:parity": "node scripts/check-parity-ledger.mjs",
+    "check:static": "node scripts/run-parallel.mjs typecheck lint lint:workflows fallow format:check test:corresponding check:features check:parity",
-    "format": "prettier --write \"{extensions,features,rule-packs,test}/**/*.{js,json,ts}\" cucumber.json \"scripts/**/*.mjs\" .fallowrc.json .prettierrc.json eslint.config.js package-lock.json package.json tsconfig.json --cache --cache-strategy content",
-    "format:check": "prettier --check --log-level warn ${CI:+--log-level log} \"{extensions,features,rule-packs,test}/**/*.{js,json,ts}\" cucumber.json \"scripts/**/*.mjs\" .fallowrc.json .prettierrc.json eslint.config.js package-lock.json package.json tsconfig.json --cache --cache-strategy content",
+    "format": "prettier --write \"{extensions,features,parity,rule-packs,test}/**/*.{js,json,ts}\" cucumber.json \"scripts/**/*.mjs\" .fallowrc.json .prettierrc.json eslint.config.js package-lock.json package.json tsconfig.json --cache --cache-strategy content",
+    "format:check": "prettier --check --log-level warn ${CI:+--log-level log} \"{extensions,features,parity,rule-packs,test}/**/*.{js,json,ts}\" cucumber.json \"scripts/**/*.mjs\" .fallowrc.json .prettierrc.json eslint.config.js package-lock.json package.json tsconfig.json --cache --cache-strategy content",
+    "parity:render": "node scripts/render-parity-ledger.mjs",
```

Notes:

- **Same commit.** `fallow dead-code` finds the scripts through the `package.json` scripts. Without `check:parity` and `parity:render` it reports all five files as unused. So the scripts and these two entries land together. `.fallowrc.json` needs no edit. ESLint needs no edit.
- **An export that only its own module uses fails.** The shape table, the ID reader, and the folder constant must not be exported.
- **No test pins these lists.** I searched `test/architecture/` and `scripts/`. `behavioral-shard-coverage.test.ts` reads `ci.yml`, but only the shard matrix.
- **The matched files**, tried with the edited patterns: `parity/hook-events.json` runs `prettier` and `npm-check`; `docs/parity/README.md` runs `npm-check`; `.planning/PROJECT.md` runs only `parity`; `docs/hooks-compatibility.md` and `.planning/ROADMAP.md` run none.
- **A change to only the ledger runs all of `ci.yml`**, the behavioral and e2e jobs included, because the workflow has one path list. That is the price of the success criterion. D-CPL1-07 accepts it.
- **`static` in CI has the planning files**, because it uses a full checkout.

### Documents to change

| File | Change |
| --- | --- |
| `.planning/codebase/STACK.md` (lines 59, 114, 119, 120) | the new hook, `check:parity` in `check:static`, the `SKIP` list, the fixers' exclude |
| `.planning/codebase/CONVENTIONS.md` (line 66) | `check:parity` in the list of `check:static` |
| `.planning/codebase/TESTING.md` (line 32) | the same list |
| `.planning/codebase/STRUCTURE.md` (lines 40, 46, 172) | the folders `parity/` and `docs/parity/` (generated), the new scripts |
| `.planning/codebase/CONCERNS.md` (line 78) | says "Other `docs/**` files remain outside the build inputs". Now `docs/parity/**` is inside |
| `.agents/skills/local-verification/rules/commands.md` (line 5) | what `check:parity` does, `--closed`, `parity:render` |
| `.agents/skills/local-verification/SKILL.md` (line 19) | the small hook, and why the two planning files are no build inputs |
| `.agents/skills/committing/SKILL.md` | one sentence: a commit that changes PROJECT.md or REQUIREMENTS.md runs `check:parity` |

`AGENTS.md` and `CONTRIBUTING.md` need no edit: they name `check:static` with no full list. The audit rule for `AGENTS.md` is Phase 24.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Scenario titles | A regular expression over `Scenario:` lines | `@cucumber/gherkin` | Rules, Outlines, Backgrounds, doc strings that hold the word `Scenario:` |
| Code tables | A regular expression over the source | `typescript` | Comments, `satisfies`, renamed constants |
| Row validation | Checks by hand for each field | `typebox` with one closed shape for each state | Extra and missing fields come for free |
| Arguments | A loop over `process.argv` | `parseArgs` of `node:util` | The loop of the other gates is a reviewed clone; a third copy needs another marker |
| JSON format | Key order and width by hand | Prettier | `format:check` covers it |

**Key insight:** the only parser that must be written by hand is the one for the decision table, because its form is ours alone.

## Runtime State Inventory

Not a rename or a migration. Omitted.

## Common Pitfalls

### Pitfall 1: A decision that only looks approved

**What goes wrong:** a row cites a decision that an agent made.
**Why it happens:** the last cell says `-- Locked`; the word "autonomously" stands in the first cell.
**How to avoid:** read both cells, last cell first. Accept only an anchored form.
**Warning signs:** the reader accepts more than 628 IDs on the tree of today.

### Pitfall 2: A reader that finds nothing passes

**What goes wrong:** a heading or a form changes, and the gate judges nothing.
**How to avoid:** floors that throw. Prototype: 1000 scenarios, 100 decisions, 1 requirement when the file exists, 1 name in a code table.
**Warning signs:** a floor that nobody tried. The trials cover all four.

### Pitfall 3: The first commit fails in its own hook

**What goes wrong:** `check:static` runs `check:parity` before the ledger, the pages, or the requirement exist.
**How to avoid:** the order in "Order of work".

### Pitfall 4: A stale page after a fixer

**What goes wrong:** a pre-commit fixer changes `parity/*.json` in the commit, so the page no longer fits.
**How to avoid:** run `SKIP=npm-check pre-commit run --files ...`, then `npm run parity:render`, then commit.

### Pitfall 5: The gap between a planning commit and CI

**What goes wrong:** a merge that changes only the two planning files runs neither the hook nor CI. The next pull request with a build input then fails for a reason that it did not cause. A commit that only deletes REQUIREMENTS.md also runs no hook, because pre-commit passes no deleted file.
**How to avoid:** nothing in this phase. D-CPL1-07 chose it. The finding names the row, so the cause is easy to see. State it in the skill.

### Pitfall 6: `zizmor` fails in a cloud session

**What goes wrong:** a commit that changes a workflow file fails with "401 Unauthorized" from `zizmor`. It also fails on the unchanged `ci.yml`.
**Why it happens:** the session sets `GH_TOKEN` and `GITHUB_TOKEN`, and the token is not good for that request.
**How to avoid:** run the commit with `env -u GH_TOKEN -u GITHUB_TOKEN`. The hook then passed on both edited workflows.

## Code Examples

These parts come from the prototype and ran on the real tree.

### The closed row shapes and the words for an error

```js
const text = Type.String({ pattern: String.raw`^\S(?:[^\n]*\S)?$` });
const version = Type.String({ pattern: String.raw`^\d+\.\d+\.\d+$` });
const decision = Type.String({ pattern: String.raw`^[A-Z][A-Za-z0-9.]*(?:-[A-Za-z0-9.]+)+$` });
const requirement = Type.String({ pattern: String.raw`^[A-Z][A-Z0-9]*-\d+$` });
const scenario = Type.String({ pattern: String.raw`^features/[a-z-]+/[a-z0-9-]+\.feature :: \S` });

const closed = { additionalProperties: false };

const gap = Type.Object(
  {
    package: Type.Enum([
      "@earendil-works/pi-coding-agent",
      "pi-subagents",
      "pi-mcp-adapter",
      "@quintinshaw/pi-dynamic-workflows",
    ]),
    version,
    missing: text,
    read: text,
  },
  closed,
);

// `text` and exactly one reason, so two properties.
const limit = Type.Object(
  {
    text,
    gap: Type.Optional(gap),
    decision: Type.Optional(decision),
    requirement: Type.Optional(requirement),
  },
  { ...closed, minProperties: 2, maxProperties: 2 },
);

const list = (item) => Type.Array(item, { minItems: 1, uniqueItems: true });

function rowShape(state, evidence) {
  return Compile(
    Type.Object(
      {
        id: Type.String({ pattern: String.raw`^[a-z]+\.[a-z]+(?:\.[A-Za-z0-9_*$-]+)+$` }),
        capability: text,
        state: Type.Literal(state),
        ...evidence,
        note: Type.Optional(text),
        claudeCode: version,
        source: Type.String({ pattern: String.raw`^(?:https://\S+|sdk\.d\.ts#\S+|binary:.+)$` }),
      },
      closed,
    ),
  );
}

const STATES = {
  open: rowShape("open", { requirement }),
  "shipped-with-limit": rowShape("shipped-with-limit", {
    scenarios: list(scenario),
    limits: list(limit),
  }),
  gap: rowShape("gap", { gaps: list(gap) }),
  deferred: rowShape("deferred", { decision }),
  declined: rowShape("declined", { decision }),
  "not-applicable": rowShape("not-applicable", { decision, why: text }),
  shipped: rowShape("shipped", { scenarios: list(scenario) }),
};

const AREA_FILE = Compile(
  Type.Object({ title: text, rows: Type.Array(Type.Unknown(), { minItems: 1 }) }, closed),
);

const quoted = (names) => names.map((name) => `"${name}"`).join(", ");

const PATTERN_WORDS = {
  version: "is not a version of three numbers, such as 2.1.358",
  claudeCode: "is not a version of three numbers, such as 2.1.358",
  decision: "is not a decision ID, such as D-CPL-01",
  requirement: "is not a requirement ID, such as PLDG-01",
  scenarios: 'does not have the form "features/<function>/<capability>.feature :: <title>"',
  id: "is not an id, such as hook.event.PreToolUse",
  source: 'is not a docs URL, "sdk.d.ts#<type>", or "binary:<text>"',
};

const reasonNeeded = () => "needs its text and one reason: a gap, a decision, or a requirement";

const WORDS = {
  required: ({ params }) => `lacks ${quoted(params.requiredProperties)}`,
  additionalProperties: ({ params }) =>
    `has ${quoted(params.additionalProperties)}, which does not belong there`,
  enum: ({ params }) => `is not one of ${quoted(params.allowedValues)}`,
  minItems: () => "is empty",
  uniqueItems: () => "names one thing twice",
  type: ({ params }) => `is not of the type ${params.type}`,
  minProperties: reasonNeeded,
  maxProperties: reasonNeeded,
  pattern: ({ instancePath }) => {
    const field = instancePath
      .split("/")
      .filter((part) => part !== "" && !/^\d+$/.test(part))
      .at(-1);

    return PATTERN_WORDS[field] ?? "is not one line of text";
  },
};

function shapeProblem(error) {
  const place = error.instancePath.slice(1).replaceAll("/", ".");
  const words = WORDS[error.keyword]?.(error) ?? error.message;

  return place === "" ? words : `${place} ${words}`;
}

/** Why `value` does not have the shape, in the words of a maintainer. */
function shapeProblems(shape, value) {
  // typebox reports a refused property a second time, under the keyword "boolean".
  return shape
    .Errors(value)
    .filter((error) => error.keyword !== "boolean")
    .map(shapeProblem);
}
```

### The scenario reader

```js
// The parser belongs to cucumber, so it is loaded through cucumber and not named as a dependency.
const cucumberRequire = createRequire(import.meta.resolve("@cucumber/cucumber"));
const { AstBuilder, GherkinClassicTokenMatcher, Parser } = cucumberRequire("@cucumber/gherkin");
const { IdGenerator } = cucumberRequire("@cucumber/messages");

const cellTexts = (rows) => rows.flatMap((row) => row.cells.map((cell) => cell.value));

function stepTexts(step) {
  return [step.text, step.docString?.content ?? "", ...cellTexts(step.dataTable?.rows ?? [])];
}

function scenarioTexts(scenario) {
  const examples = scenario.examples.flatMap(({ tableHeader, tableBody }) =>
    cellTexts(tableHeader === undefined ? [] : [tableHeader, ...tableBody]),
  );

  return [scenario.name, ...scenario.steps.flatMap(stepTexts), ...examples];
}

// The scenarios of a feature or a rule, each with the steps of every Background that it runs.
function collectScenarios(children, inherited) {
  const background = [
    ...inherited,
    ...children.flatMap((child) => child.background?.steps ?? []).flatMap(stepTexts),
  ];

  return children.flatMap(({ rule, scenario }) => {
    if (rule !== undefined) {
      return collectScenarios(rule.children, background);
    }

    return scenario === undefined
      ? []
      : [{ title: scenario.name, text: [...background, ...scenarioTexts(scenario)].join("\n") }];
  });
}
```

### The decision reader

```js
// The IDs at the start of the first cell: `D-PG7-01/02/03`, `D-12-01..03`, `D-PG6-13 to D-PG6-17`,
// `D-PL3-04 / D-PL3-05`, and `D-P3-01, D-P3-02`.
const ONE_ID = String.raw`[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9.]+?)*-(?:[A-Z]?\d+[a-z]?|[A-Z])`;
const ID_SEPARATOR = String.raw`(?:\.\.|/| / |, | to )`;
const LEADING_IDS = new RegExp(
  String.raw`^${ONE_ID}(?:${ID_SEPARATOR}(?:${ONE_ID}|\d+[a-z]?))*(?=[\s:]|$)`,
);

function numberedIds(first, last) {
  const [, stem, digits] = /^(.*?)(\d+)$/.exec(first);
  const count = Number(/\d+$/.exec(last)[0]) - Number(digits);

  return Array.from(
    { length: count },
    (_, index) => `${stem}${String(Number(digits) + index + 1).padStart(digits.length, "0")}`,
  );
}

function decisionIds(cell) {
  const lead = LEADING_IDS.exec(cell)?.[0] ?? "";
  const ids = [];

  // The capture group keeps the separators, at the odd places.
  const parts = lead.split(/(\.\.|\/| \/ |, | to )/).map((part) => part.trim());

  for (let index = 0; index < parts.length && lead !== ""; index += 2) {
    const previous = ids.at(-1);
    const id = /^\d/.test(parts[index])
      ? previous.replace(/\d+[a-z]?$/, parts[index])
      : parts[index];
    const isRange = parts[index - 1] === ".." || parts[index - 1] === "to";
    ids.push(...(isRange ? numberedIds(previous, id) : [id]));
  }

  return { ids, rest: cell.slice(lead.length) };
}

// The text of the parenthesis that starts right after the IDs, or after one word such as `amended`.
function leadingParenthesis(rest) {
  const start = /^(?: \+ review [a-z]+| [a-z]+)? \(/.exec(rest)?.[0].length;

  if (start === undefined) {
    return "";
  }

  let depth = 1;
  let end = start;

  while (end < rest.length && depth > 0) {
    depth += { "(": 1, ")": -1 }[rest[end]] ?? 0;
    end += 1;
  }

  return rest.slice(start, end - 1);
}

const STATUS =
  /^(?<mark>✓ Good|✓ User (?:decided|accepted)|-- Locked)(?: \((?<detail>.*?)\))?(?<tail>[.;].*)?$/;
const APPROVAL =
  /^(?:(?:maintainer|user) (?:decision|review)(?: on)?|(?:confirmed|accepted|decided|approved) by the (?:maintainer|user)(?: review)?(?: on)?) \d{4}-\d{2}-\d{2}\b/;
const ENDED = /\b(?:superseded|reversed|deferred|withdrawn)\b/i;
const WAITS =
  /\bpending\b|\bnot (?:yet )?(?:confirmed|reviewed|approved)\b|\bwithout (?:the )?(?:maintainer|user)\b/i;
const AGENT =
  /\bautonomous(?:ly)?\b|\borchestrator\b|\bdiscuss decision\b|\bproposed\b|\brecommended answer\b/i;

const isApproved = (note) => note.split(/[,;] /).some((clause) => APPROVAL.test(clause.trim()));

// A plain status says nothing about its author, so the parenthesis of the first cell decides.
function plainProblem(origin) {
  if (ENDED.test(origin)) {
    return "was superseded, reversed, or deferred";
  }

  if (isApproved(origin)) {
    return undefined;
  }

  if (WAITS.test(origin)) {
    return "waits for the maintainer's review";
  }

  return AGENT.test(origin) ? "was made by an agent, and nobody confirmed it" : undefined;
}

/** Why a decision is no evidence, or undefined when the maintainer or the user stands behind it. */
export function decisionProblem({ origin, status }) {
  if (status === "") {
    return "has no status";
  }

  if (/^\W*(?:superseded|reversed|deferred)\b/i.test(status)) {
    return "was superseded, reversed, or deferred";
  }

  const parts = STATUS.exec(status)?.groups;

  if (parts === undefined) {
    return `has a status that the gate does not know: "${status.slice(0, 60)}"`;
  }

  const { mark, detail = "", tail = "" } = parts;

  if (ENDED.test(tail)) {
    return "was superseded or reversed in part";
  }

  if (WAITS.test(`${detail} ${tail}`)) {
    return "waits for the maintainer's review";
  }

  if (mark.startsWith("✓ User") || isApproved(detail)) {
    return undefined;
  }

  if (detail === "") {
    return plainProblem(origin);
  }

  return AGENT.test(detail)
    ? "was made by an agent, and nobody confirmed it"
    : `has a status that the gate does not know: "${status.slice(0, 60)}"`;
}

/** The rows of the Key Decisions table by ID. Two rows can hold one ID, so each ID has a list. */
export function readDecisions(projectRoot) {
  const lines = readFileSync(path.join(projectRoot, DECISIONS_FILE), "utf8").split("\n");
  const start = lines.indexOf("## Key Decisions");
  const decisions = new Map();

  for (let index = start + 1; start !== -1 && index < lines.length; index += 1) {
    if (lines[index].startsWith("## ")) {
      break;
    }

    // A pipe in a code span also splits a cell, as on GitHub. Only the first and last cell count.
    const cells = lines[index].split(/(?<!\\)\|/).slice(1, -1);
    const { ids, rest } = decisionIds((cells[0] ?? "").trim().replace(/^\*\*/, ""));
    const row = {
      line: index + 1,
      origin: leadingParenthesis(rest),
      status: cells.length < 3 ? "" : cells.at(-1).trim(),
    };

    for (const id of ids) {
      decisions.set(id, [...(decisions.get(id) ?? []), row]);
    }
  }

  return atLeast(FLOORS.decisions, decisions, `decisions in ${DECISIONS_FILE}`);
}
```

### The code table reader

```js
// What a constant holds under `as const`, `satisfies`, `new Set(...)`, and `Object.freeze(...)`.
function bareValue(node) {
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    return bareValue(node.expression);
  }

  const isWrapper =
    (ts.isNewExpression(node) && node.expression.getText() === "Set") ||
    (ts.isCallExpression(node) && node.expression.getText() === "Object.freeze");

  return isWrapper && node.arguments?.length === 1 ? bareValue(node.arguments[0]) : node;
}

/** The texts of the list constant `name` in `file`, read from the syntax tree. */
export function readCodeTable(projectRoot, file, name) {
  const source = readFileSync(path.join(projectRoot, file), "utf8");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.ESNext, true);
  const constant = tree.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => statement.declarationList.declarations)
    .find((declaration) => declaration.name.getText() === name);

  if (constant?.initializer === undefined) {
    throw new Error(`${file} has no constant ${name}, which the gate compares with the ledger`);
  }

  const value = bareValue(constant.initializer);

  if (!ts.isArrayLiteralExpression(value) || !value.elements.every(ts.isStringLiteralLike)) {
    throw new Error(`${file}: ${name} is not a plain list of texts, so the gate cannot read it`);
  }

  return atLeast(1, new Set(value.elements.map((element) => element.text)), `names in ${name}`);
}
```

### The whole-word name check

```js
const splitWords = (name) =>
  name
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replaceAll(/[_-]/g, " ")
    .toLowerCase();

// Whole words only, so that a scenario of `StopFailure` does not count for `Stop`.
function holdsName(text, name) {
  const forms = [name, splitWords(name)].map((form) =>
    form.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`),
  );

  return new RegExp(`(?<![A-Za-z0-9])(?:${forms.join("|")})(?![A-Za-z0-9])`).test(text);
}
```

## Order of work

1. `.planning/PROJECT.md`: the SC-1 edit. It is independent.
2. The five scripts, `check:parity` and `parity:render` in `package.json`, `parity/hook-events.json`, and the pages, in one commit. This needs `01-GAP-REVIEW.md` for the gap rows. With `parity/` in the Prettier globs from the start, the file is formatted.
3. The wiring: `check:static`, `ci.yml`, `lint.yml`, `.pre-commit-config.yaml`.
4. The trials, with the output in the SUMMARY.
5. The documents.

Steps 2 and 3 can be one plan. The exclude of `mdformat` and `markdownlint-cli2` must stand in `.pre-commit-config.yaml` no later than the first commit of the pages.

## The trials

How to run one: copy `parity/`, `docs/parity/`, `features/`, `package.json`, the two planning files, and the two code files to a scratch folder, change one thing, and run `node scripts/check-parity-ledger.mjs --root <folder>`. The driver of the prototype is `/tmp/claude-0/s/516178347256/scratchpad/phase1-research/trials.mjs`. It takes 54 seconds for all.

The output of the prototype. The first line of each entry names what was planted. "..." stands for lines that I cut.

```text
## nothing planted (exit 0)
Parity gate passed.
## no state (exit 1)
parity/hook-events.json: hook.event.Stop: has no state. The states are "open", "shipped-with-limit", "gap", "deferred", "declined", "not-applicable", "shipped"
Parity gate failed with 1 finding(s).
## state gap-pi (exit 1)
parity/hook-events.json: hook.event.CwdChanged: has the state "gap-pi", which does not exist. The states are "open", "shipped-with-limit", "gap", "deferred", "declined", "not-applicable", "shipped"
Parity gate failed with 1 finding(s).
## shipped row with a requirement (exit 1)
parity/hook-events.json: hook.event.Stop: has "requirement", which does not belong there
Parity gate failed with 1 finding(s).
## shipped row with no scenarios (exit 1)
parity/hook-events.json: hook.event.Stop: lacks "scenarios"
Parity gate failed with 1 finding(s).
## empty scenarios (exit 1)
parity/hook-events.json: hook.event.Stop: scenarios is empty
Parity gate failed with 1 finding(s).
## no version (exit 1)
parity/hook-events.json: hook.event.Stop: lacks "claudeCode"
Parity gate failed with 1 finding(s).
## version 2.1 (exit 1)
parity/hook-events.json: hook.event.Stop: claudeCode is not a version of three numbers, such as 2.1.358
Parity gate failed with 1 finding(s).
## source is a word (exit 1)
parity/hook-events.json: hook.event.Stop: source is not a docs URL, "sdk.d.ts#<type>", or "binary:<text>"
Parity gate failed with 1 finding(s).
## row is a string (exit 1)
parity/hook-events.json: row 4: is not an object
hook.event.Elicitation: has no row
Parity gate failed with 2 finding(s).
## limit with two reasons (exit 1)
parity/hook-events.json: hook.event.Notification: limits.0 needs its text and one reason: a gap, a decision, or a requirement
Parity gate failed with 1 finding(s).
## limit with no reason (exit 1)
parity/hook-events.json: hook.event.Notification: limits.0 needs its text and one reason: a gap, a decision, or a requirement
Parity gate failed with 1 finding(s).
## duplicate id (exit 1)
parity/hook-events.json: hook.event.Elicitation: stands twice
Parity gate failed with 1 finding(s).
## rows not sorted (exit 1)
parity/hook-events.json: hook.event.Elicitation: stands after hook.event.ElicitationResult. Sort the rows by id
Parity gate failed with 1 finding(s).
## scenario gone (exit 1)
parity/hook-events.json: hook.event.Stop: cites a scenario that does not exist: features/hook/prompt-and-stop.feature :: No such title
Parity gate failed with 1 finding(s).
## citation of another event (exit 1)
parity/hook-events.json: hook.event.PreCompact: cites no scenario that names PreCompact
Parity gate failed with 1 finding(s).
## Stop cites a StopFailure scenario (exit 1)
parity/hook-events.json: hook.event.Stop: cites no scenario that names Stop
Parity gate failed with 1 finding(s).
## title twice in one file (exit 1)
parity/hook-events.json: hook.event.Stop: cites a title that 2 scenarios of the file have: features/hook/prompt-and-stop.feature :: Every blocking stop hook's reason reaches the model in one feedback message
Parity gate failed with 1 finding(s).
## decision does not exist (exit 1)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-CPL-99, which .planning/PROJECT.md does not hold
Parity gate failed with 1 finding(s).
## decision waits (exit 1)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-RG5-02, which waits for the maintainer's review (.planning/PROJECT.md:3127)
Parity gate failed with 1 finding(s).
## decision an agent made (exit 1)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-CF1-01, which was made by an agent, and nobody confirmed it (.planning/PROJECT.md:2712)
Parity gate failed with 1 finding(s).
## agent named in first cell (exit 1)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-PS-04, which was made by an agent, and nobody confirmed it (.planning/PROJECT.md:3221)
Parity gate failed with 1 finding(s).
## decision superseded (exit 1)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-21, which was superseded, reversed, or deferred (.planning/PROJECT.md:2432)
Parity gate failed with 1 finding(s).
## decision in two rows (exit 1)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-05-01, which two rows of .planning/PROJECT.md hold (lines 2514 and 2531)
Parity gate failed with 1 finding(s).
## decision with evidence for a status (exit 1)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-SG-01, which has a status that the gate does not know: "Phase 2: the `{git missing}` message, and the git check befo" (.planning/PROJECT.md:3046)
Parity gate failed with 1 finding(s).
## gap without missing API (exit 1)
parity/hook-events.json: hook.event.CwdChanged: gaps.0 lacks "missing"
Parity gate failed with 1 finding(s).
## gap without version (exit 1)
parity/hook-events.json: hook.event.CwdChanged: gaps.0 lacks "version"
Parity gate failed with 1 finding(s).
## gap of an unknown package (exit 1)
parity/hook-events.json: hook.event.CwdChanged: gaps.0.package is not one of "@earendil-works/pi-coding-agent", "pi-subagents", "pi-mcp-adapter", "@quintinshaw/pi-dynamic-workflows"
Parity gate failed with 1 finding(s).
## decision with no status (exit 1)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-09-13, which has no status (.planning/PROJECT.md:2518)
Parity gate failed with 1 finding(s).
## gap below the floor (exit 1)
parity/hook-events.json: hook.event.CwdChanged: has a gap that was read at @earendil-works/pi-coding-agent 1.9.9, below the floor 1.11.0. Read it again
Parity gate failed with 1 finding(s).
## floor raised (exit 1)
parity/hook-events.json: hook.event.Elicitation: has a gap that was read at pi-mcp-adapter 7.0.1, below the floor 7.1.0. Read it again
parity/hook-events.json: hook.event.ElicitationResult: has a gap that was read at pi-mcp-adapter 7.0.1, below the floor 7.1.0. Read it again
Parity gate failed with 2 finding(s).
## code runs an event that the ledger calls a gap (exit 1)
hook.event.CwdChanged: is "gap", but ADMITTED_EVENT_NAMES in the code admits it
Parity gate failed with 1 finding(s).
## code no longer runs an event (exit 1)
hook.event.StopFailure: is "shipped", but ADMITTED_EVENT_NAMES in the code does not admit it
Parity gate failed with 1 finding(s).
## event missing in the ledger (exit 1)
hook.event.ConfigChange: has no row
Parity gate failed with 1 finding(s).
## event unknown to the code (exit 1)
hook.event.CwdChanged: is no event of CLAUDE_HOOK_EVENTS in the code
Parity gate failed with 1 finding(s).
## table renamed (exit 1)
extensions/pi-claude-marketplace/domain/components/hook-events.ts has no constant ADMITTED_EVENT_NAMES, which the gate compares with the ledger
## table computed (exit 1)
extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts: CLAUDE_HOOK_EVENTS is not a plain list of texts, so the gate cannot read it
## table empty (exit 1)
the reader found 0 names in ADMITTED_EVENT_NAMES, fewer than 1
## requirement does not exist (exit 1)
parity/hook-events.json: hook.event.Setup: names the requirement PHEV-99, which .planning/REQUIREMENTS.md does not hold
Parity gate failed with 1 finding(s).
## requirement checked off (exit 1)
parity/hook-events.json: hook.event.Setup: waits for PHEV-10, which is checked off in .planning/REQUIREMENTS.md
Parity gate failed with 1 finding(s).
## no REQUIREMENTS.md (exit 1)
parity/hook-events.json: hook.event.ConfigChange: names the requirement PHEV-05, which .planning/REQUIREMENTS.md does not hold
parity/hook-events.json: hook.event.FileChanged: names the requirement PHEV-04, which .planning/REQUIREMENTS.md does not hold
parity/hook-events.json: hook.event.InstructionsLoaded: names the requirement PHEV-03, which .planning/REQUIREMENTS.md does not hold
parity/hook-events.json: hook.event.Interrupt: names the requirement PHEV-09, which .planning/REQUIREMENTS.md does not hold
parity/hook-events.json: hook.event.MessageDisplay: names the requirement PHEV-08, which .planning/REQUIREMENTS.md does not hold
parity/hook-events.json: hook.event.Notification: names the requirement PHEV-12, which .planning/REQUIREMENTS.md does not hold
... 7 more lines; last: Parity gate failed with 12 finding(s).
## requirements in another form (exit 1)
the reader found 0 requirements in .planning/REQUIREMENTS.md, fewer than 1
## page edited by hand (exit 1)
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 1 finding(s).
## ledger changed, page not (exit 1)
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 1 finding(s).
## page with no ledger (exit 1)
docs/parity/old.md: belongs to no ledger file. Delete it
Parity gate failed with 1 finding(s).
## pages deleted (exit 1)
docs/parity/README.md: is not current. Run npm run parity:render
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 2 finding(s).
## ledger folder empty (exit 1)
parity/ holds no ledger file
## ledger is not JSON (exit 1)
parity/hook-events.json: is not JSON (Expected ',' or ']' after array element in JSON at position 16931 (line 400 column 2))
## field beside rows (exit 1)
parity/hook-events.json: has "count", which does not belong there
## no features (exit 1)
the reader found 0 scenarios under features/, fewer than 1000
## decisions under another heading (exit 1)
the reader found 0 decisions in .planning/PROJECT.md, fewer than 100
## --closed (exit 1)
parity/hook-events.json: hook.event.ConfigChange: is not closed: it waits for PHEV-05
parity/hook-events.json: hook.event.FileChanged: is not closed: it waits for PHEV-04
parity/hook-events.json: hook.event.InstructionsLoaded: is not closed: it waits for PHEV-03
parity/hook-events.json: hook.event.Interrupt: is not closed: it waits for PHEV-09
parity/hook-events.json: hook.event.MessageDisplay: is not closed: it waits for PHEV-08
parity/hook-events.json: hook.event.Notification: is not closed: it waits for PHEV-12
... 7 more lines; last: Parity gate failed with 12 finding(s).
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Hand-written state columns in five compatibility pages | A ledger with evidence that a gate checks | this phase | The old columns stay until Phase 24 (PLDG-05) |

**Deprecated/outdated:** the states `gap-pi` and `gap-companion` and the script form of `.planning/research/ARCHITECTURE.md`. CONTEXT.md replaces them.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The seven gap events are gaps | The 35 rows | A wrong gap row. `01-GAP-REVIEW.md` decides |
| A2 | The placeholder is dropped as HTML by GitHub when it is not escaped | The generated pages | None: the escape does no harm |
| A3 | `gsd-complete-milestone` is the only step that removes REQUIREMENTS.md | Requirements | A finding for each open row, with a clear text |

## Open Questions (RESOLVED)

1. **Do the gap rows change?**
   - What we know: the shape, the rules, and the page take any split of open and gap rows.
   - What's unclear: the result of `01-GAP-REVIEW.md`.
   - Recommendation: write the gap rows last. Add a requirement and a ROADMAP phase first for each row that becomes `open`.
   - RESOLVED: no row is a gap. D-CPL1-09 gives the split and the requirement of each open row.
2. **Does a plain `✓ Good` prove an approval?**
   - What we know: D-CPL1-03 accepts it. No Phase 1 row depends on it: D-CPL-03 names the maintainer.
   - Recommendation: keep it, and say it in the script header.
   - RESOLVED: D-CPL1-03 keeps it.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | all scripts | yes | 24.24.0 | -- |
| npm packages in `node_modules` | all scripts | yes | -- | -- |
| `pre-commit` | the hooks | yes | 4.7.0 | -- |
| `trufflehog` hook | commits | no (network policy) | -- | `SKIP=trufflehog`, which the session exports |
| `zizmor` hook | commits of workflow files | only without the token variables | 1.30.1 | Pitfall 6 |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | The gate itself, over the real tree. No unit test: the project has none for its gate scripts, and forbids a committed planted fault |
| Config file | none |
| Quick run command | `npm run check:parity` (0.8 seconds) |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| PLDG-01 | 35 rows, each with an id, one state, evidence, and a version; the page shows them | gate | `npm run check:parity` | no, this phase makes it |
| PLDG-01 | the page is the ledger's page | gate | `npm run parity:render && git diff --exit-code docs/parity` | no |
| PLDG-02 | each rule refuses its fault, with the row and the reason | trials in a scratch copy | `node scripts/check-parity-ledger.mjs --root <copy>` | output in the SUMMARY, not committed as a test |
| PLDG-02 | `npm run check` runs the gate | static | `CI=1 npm run check:static` prints "Parity gate passed." | no |
| PLDG-02 | a commit of only a planning file runs only this gate | hook | `pre-commit run --files .planning/PROJECT.md` | no |
| PLDG-02 | a ledger-only pull request runs CI | review | read `build_inputs` in `ci.yml` | -- |

### Sampling Rate

- **Per task commit:** `npm run check:parity`, `npx eslint scripts --max-warnings 0`, `npm run fallow`
- **Per wave merge:** `npm run check:merge`
- **Phase gate:** `npm run check` green before `/gsd-verify-work`

### Wave 0 Gaps

None. The scripts are the deliverable, and they need no framework.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- |
| V3 Session Management | no | -- |
| V4 Access Control | no | -- |
| V5 Input Validation | yes | Closed `typebox` shapes; a package name from a closed list |
| V6 Cryptography | no | -- |

### Known Threat Patterns for a repository gate

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A ledger text that puts HTML or a link on the page | Tampering | Titles are escaped. The other texts are reviewed in the pull request, and GitHub cleans HTML |
| A gate that passes when its input is gone | Repudiation | Floors that throw |
| A pull request from a fork that runs changed scripts | Elevation of privilege | No change: `static` has `contents: read` and no secret, and already runs the scripts of the pull request |

The gate starts no process, uses no network, and writes nothing. Only `parity:render` writes, to fixed paths under `docs/parity/`. A page name comes from a file name of `parity/`.

## Project Constraints (from CLAUDE.md)

From `AGENTS.md`:

- Work on a `features/<name>` branch. Do not commit to `main`. Do not rebase. Do not use `--no-verify`.
- Commit as `.agents/skills/committing/SKILL.md` describes. End commit messages with the attribution lines of the session.
- `npm run check` stays green: typecheck, ESLint with no warning, Fallow, Prettier, pairing, tests, direct coverage.
- A passing commit hook does not satisfy a GSD gate. `npm run check:merge` runs after each wave, `npm run check` at the end of the phase.
- Every plan SUMMARY has a `## Threat Flags` section, also when the answer is "None".
- Prefix `gsd-tools windows append --description` with `[parity-ledger]`. Do not edit `.planning/WINDOWS.md` by hand.
- When a decision amends a constraint in `PROJECT.md`, add its ID to the constraint and put the detail in the row.
- Load the `fallow` skill before you delete an "unused" export or merge duplicated code.
- Comments hold decision and requirement IDs, and no phase or plan number, count, date, or measurement (`.agents/skills/typescript-style/rules/comments.md`). No committed planted fault for a gate (`CONVENTIONS.md`).
- This phase changes no `/claude:plugin` behavior, so it needs no new cucumber scenario.
- Offer a version bump and a CHANGELOG entry before the pull request, not in this phase.

## Sources

### Primary (HIGH confidence)

- The repository at `b7812ea`: files as cited above, and the prototype runs in the scratch clone
- The pre-commit hooks of `.pre-commit-config.yaml`, run on the rendered files
- `code.claude.com/docs/en/hooks.md` - one heading for each of the 35 events

### Secondary (MEDIUM confidence)

- `.planning/research/FEATURES-HOOKS.md` section 1 - states of the open and gap events, not checked again here

### Tertiary (LOW confidence)

- None

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - all installed, all used in the prototype
- Architecture: HIGH - the prototype passes every static gate that I ran
- Pitfalls: HIGH - 1, 2, and 6 were seen during the research. 3, 4, and 5 follow from the wiring and were not tried

**What was run on the prototype:** `check:parity`, ESLint on the five scripts, `npm run fallow`, `fallow audit --base b7812ea`, `format:check`, the pre-commit hooks, the trials, and the cited scenarios on the real tree. The whole `npm run check:static` passes in the clone with `check:parity` in it, and so does `npm run test:unpaired`. `test:integration`, `check:merge`, and the whole behavioral suite were not run.

**Research date:** 2026-12-26
**Valid until:** 2027-01-25. The counts change with each new decision row or scenario.
