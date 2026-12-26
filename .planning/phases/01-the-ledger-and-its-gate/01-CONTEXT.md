# Phase 1: The Ledger and Its Gate - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

One ledger with a row for each of the 35 hook events, one rendered page for them, and a gate in `npm run check` that refuses a row that is not true (PLDG-01, PLDG-02).

Out of this phase: the rows of every other area (Phase 2), the check of new Claude Code releases (Phase 3), and the state columns of the hand-written pages (Phase 24).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

### Decision index

- **D-CPL1-01:** The seven states of a row, and what each one needs.
- **D-CPL1-02:** `not-applicable` is a state of its own and needs a decision that the maintainer approved.
- **D-CPL1-03:** The gate trusts a decision only when its status says that the maintainer or the user made or confirmed it.
- **D-CPL1-04:** An `open` row names a requirement that REQUIREMENTS.md holds and that is not checked off.
- **D-CPL1-05:** A `shipped` row cites a scenario whose text holds the name of the capability.
- **D-CPL1-06:** Files, ids, and the rendered pages.
- **D-CPL1-07:** Where the gate runs.
- **D-CPL1-08:** Each gap row of this phase is read a second time before it enters the ledger.
- **D-CPL1-09:** A row is a gap only when no public API lets the extension carry or build the capability.

### The states (D-CPL1-01)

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

### Not applicable (D-CPL1-02)

- D-CPL-01 names three outcomes, and this is a fourth one. It stays apart from `declined`, because "has no meaning here" and "we chose not to" are different answers.
- The maintainer did not answer whether the state may exist. So the schema has it, and no row uses it until the maintainer approves the decision that it names. Until then such a row is `open` and names requirement PLDG-09, which this phase adds and which stays open until the maintainer's review.
- None of the 35 events needs this state.

### Decisions as evidence (D-CPL1-03)

- The gate reads the rows under `## Key Decisions` of `.planning/PROJECT.md`: the IDs in the first cell and the status in the last cell. It understands a first cell with several IDs (`D-PG7-01/02/03`, `D-12-01..03`).
- It fails closed. It accepts a status only when the text says that the maintainer or the user decided, reviewed, or confirmed it. A plain old form (`✓ Good`, `Locked`) that names nobody does not count (amended 2026-12-26 after the verification: no command can tell who stood behind it). It refuses "pending", "has not confirmed", "settled autonomously" or "autonomous decision" without a confirmation, "Superseded", and "Reversed". It refuses a wording that it does not know, and names it.
- The row "Two scopes only" gets its ID SC-1.
- Amended after research: the reader takes the last cell first. When that cell says nothing about an author, it also reads the parenthesis after the IDs in the first cell, because 87 rows say "settled autonomously" only there. An approval in the last cell wins.
- Amended after research: a decision ID that stands in two rows is refused, and the finding names both lines. Five IDs do today. A plain `✓ Good` or `-- Locked` with no author in either cell does not count, as amended above, and the script header says so.
- D-SG-01 to D-SG-40 hold evidence in place of a status, so no row can cite them until the maintainer gives them one.

### Open rows (D-CPL1-04)

- PLDG-02 asks that the requirement exists. This phase asks more: a requirement that is checked off (`- [x]`) cannot carry an open row. That is how parity-gaps closed 42 of 42 requirements with gaps left.
- With `--closed`, the gate refuses every `open` row and every limit with a `requirement`. The milestone audit uses this form.

### The name check (D-CPL1-05)

- For at least one cited scenario of a `shipped` or `shipped-with-limit` row, the title, the steps, the tables, or the doc strings hold the last part of the id, or the same words split and in lower case (`async rewake` for `asyncRewake`).
- It catches a wrong citation. It does not prove a right one, and the script says so in its header.
- Amended after research: the name matches as whole words, because `Stop` also stands inside `StopFailure` and `SubagentStop`.

### Files, ids, and pages (D-CPL1-06)

- `parity/hook-events.json` is the source. Prettier formats it. Rows are sorted by id, and the gate checks the order. No count and no date stands in the data.
- The id is Claude Code's own name: `hook.event.PreToolUse`. One row for each event. A part of an event that has another state, such as a load reason of `InstructionsLoaded`, gets a row of its own in Phase 2, and the event's row says so in its `note`.
- `docs/parity/hook-events.md` is rendered from it, and `docs/parity/README.md` is a rendered index: what the states mean, and the number of rows in each state for each area. Each page says that it is generated and names the command.
- A page uses plain words for the states: Works; Works, with a limit; Not built yet; Deferred; Declined; Not possible today; Not applicable.
- The renderer writes what the pre-commit fixers leave alone, or the fixers skip `docs/parity/`.
- Settled by research: `mdformat` and `markdownlint-cli2` exclude `docs/parity/`. No other fixer changes the files.

### Where the gate runs (D-CPL1-07)

- `check:parity` joins `check:static`, so it runs in the commit hook, in `check:merge`, in `npm run check`, and in CI. `parity:render` writes the pages. The gate uses no network.
- `parity/**` and `docs/parity/**` join the build inputs of `ci.yml` and the `files` of the `npm-check` hook. `parity/` joins the Prettier globs.
- `.planning/PROJECT.md` and `.planning/REQUIREMENTS.md` do not join the build inputs, because every planning commit would then run the commit check. A small pre-commit hook runs only `check:parity` when a commit changes one of these two files. The Lint workflow skips it, because it has no npm packages there.
- The gate compares the ledger with the tables of the code in both directions: `ADMITTED_EVENT_NAMES` (an event is shipped if and only if it stands there) and `CLAUDE_HOOK_EVENTS` (the same 35 names). It reads them from the syntax tree, so no constant is exported for a script. A table that is gone or empty is a failure.
- Each reader has a floor (scenarios, decisions, requirements, code tables), so a broken reader cannot pass.
- Amended after research: the floor of the requirement reader holds only when REQUIREMENTS.md exists, because the file is gone between milestones. Without it, each row that names a requirement is refused.
- Accepted limit: a merge that changes only PROJECT.md or REQUIREMENTS.md runs neither the hook nor CI. The next commit or pull request that runs the gate finds the fault.
- No planted bad row and no test for one is committed (project rule). The plan that builds the gate tries each rule with planted rows in a scratch copy and writes the output into its SUMMARY.

### The gap rows (D-CPL1-08)

- The research marks seven events as gaps: `PermissionDenied`, `TeammateIdle`, `CwdChanged`, `DirectoryAdded`, `WorktreeRemove`, `Elicitation`, and `ElicitationResult`. It also marks a part of `InstructionsLoaded` and a part of `WorktreeCreate`. Wrong gap claims are the reason for this milestone. So a second reader looks for a route in Pi and the companions for each one, before the row is written. A row with a route becomes `open`, and gets a requirement. The result stands in `01-GAP-REVIEW.md`.

### What counts as a gap (D-CPL1-09)

- The second reader found a public route for every case. So this phase writes no gap row, and `01-CONTEXT.md` wins over the split of rows in `01-RESEARCH.md`.
- "Pi has no such event" and "Pi lacks the feature, but the extension can build it" are not gaps. The first reader used that rule for `Setup` and not for the others. One rule now holds for all rows.
- The split of the 35 events is: 14 `shipped`; `Notification` `shipped-with-limit` (PHEV-12); 2 `deferred` (`TaskCreated`, `TaskCompleted`, D-CPL-03); 18 `open`.
- The 18 open events: `PostToolBatch` PHEV-01, `PermissionRequest` PHEV-02, `InstructionsLoaded` PHEV-03, `FileChanged` PHEV-04, `ConfigChange` PHEV-05, `PreModelSwitch` PHEV-06, `PreSkillShellCommand` PHEV-07, `MessageDisplay` PHEV-08, `Interrupt` PHEV-09, `Setup` PHEV-10, `WorktreeCreate` PHEV-11, `Elicitation` and `ElicitationResult` PHEV-14, `PermissionDenied` PHEV-15, and `TeammateIdle`, `CwdChanged`, `DirectoryAdded` and `WorktreeRemove` PHEV-16.
- The `note` of `InstructionsLoaded` and of `PermissionDenied` says which part waits for PHEV-16.
- PHEV-16 waits for the maintainer: build the feature, defer it, or decline it.
- The trials of the gate still cover each rule for a `gap` row.

### Claude's Discretion

- The split of the script into modules, the texts of the findings, and the layout of the page tables.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

- `.planning/research/ARCHITECTURE.md` sections 1 and 2, "Pitfalls", and the appendix (the design, the measured numbers, and what is wrong with other forms). Where it and this file differ, this file wins.
- `.planning/research/FEATURES-HOOKS.md` section 1 (the 35 events, rows EV-01 to EV-39)
- `.planning/REQUIREMENTS.md` (closing states, PLDG-01, PLDG-02) and `.planning/ROADMAP.md` (Phase 1, milestone rules)
- `.planning/PROJECT.md`, `## Key Decisions`, rows D-CPL-01 to D-CPL-05. The file is 3.3 MB: search it, do not read it whole.
- `.agents/skills/local-verification/SKILL.md`, `.agents/skills/committing/SKILL.md`, `.agents/skills/cucumber/rules/features.md`
- Code: `extensions/pi-claude-marketplace/domain/components/hook-events.ts`, `extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts`
- Scripts to follow: `scripts/check-features.mjs` (reads scenarios with gherkin), `scripts/check-corresponding-tests.mjs` (reads TypeScript syntax trees), `scripts/check-workflow-install-scripts.mjs` (the form of a gate), `scripts/wire-schema.mjs` with `scripts/generate-wire-schema.mjs` (a rendered file and its drift check)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets

- `typebox` for the row schema, `typescript` for the syntax trees, and `@cucumber/gherkin` through `@cucumber/cucumber` for the scenarios. No new dependency.
- 2,896 scenarios; no title occurs twice in one file. So `<feature file> :: <title>` is a unique key, and the gate refuses a duplicate title in one file.

### Established Patterns

- A gate script collects every finding, prints one line for each to stderr, sets exit code 1, and prints a success line only with `CI` set.
- A gate's run over the real tree is its only committed proof.

### Integration Points

- `package.json` scripts (`check:static`, `format`, `format:check`), `.github/workflows/ci.yml` (`build_inputs`), `.github/workflows/lint.yml` (`SKIP`), `.pre-commit-config.yaml` (`npm-check`, `prettier`, `mdformat`, `markdownlint-cli2`, `check-added-large-files` at 64 KB), and the documents that describe the gates: `.planning/codebase/STACK.md`, `CONVENTIONS.md`, `TESTING.md`, `STRUCTURE.md`, and `.agents/skills/local-verification/`.

</code_context>

<specifics>
## Specific Ideas

- The page is what the maintainer opens to answer "is this closed?". A reader must see at once what is not built, and why.

</specifics>

<deferred>
## Deferred Ideas

- The state columns of the hand-written pages leave in Phase 24 (PLDG-05).
- The rule in AGENTS.md that a parity milestone is audited against the ledger: Phase 24 (PLDG-08).

</deferred>
