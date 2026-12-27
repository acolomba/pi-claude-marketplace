# Phase 2: Every Row and the Corrected Documents - Research

**Researched:** 2026-12-26
**Domain:** data of the parity ledger, its gate, and corrections in documents
**Confidence:** HIGH for the counts, the gate, and the places of the claims. MEDIUM for the proposed states. LOW for the scenarios that a word search found.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

- **D-CPL2-01 (ids):** Where Claude Code has a name, the id is that name in the families that the extractors of the release check use (`hook.input.<Event>.<field>`, `*` for fields of all events, `hook.output.*`, `hook.handler.<type>.<field>`, `manifest.*`, `marketplace.*`, `frontmatter.*`). So Phase 3 can compare names with ids. A constant such as `hook_event_name` gets a row too, so that the comparison needs no list of exceptions. A part with another state gets one more segment (`hook.output.PreToolUse.permissionDecision.defer`). Behavior with no upstream name gets `<area>.behavior.<kebab-words>`. An id never changes later. A space in a command becomes a dot (`cli.plugin.install`).
- **D-CPL2-02 (name check):** The name check does not apply to `*.behavior.*` ids, because their words are ours. Every other id keeps it. The page shows the cited titles, so a reader can judge.
- **D-CPL2-03 (a row that works but has no scenario):** Search for a scenario first, by behavior and not only by name. When none exists and the existing steps can state it, write it. When neither is practical, the row is `open`, names the new requirement PLDG-10, and its note says that the behavior works and that no scenario proves it. It never becomes `shipped` on a reading alone. The label of `open` on the page must cover this case.
- **D-CPL2-12 (decisions as evidence):** A `declined` or `deferred` row cites a decision whose row names the maintainer or the user (D-CPL1-03 as amended). A row whose decision names nobody, SC-1 and APL-D1 among them, is `open` with PLDG-09, and it joins the list for the maintainer.
- **D-CPL2-13 (the gate grows with the ledger):** The gate compares the handler types, the unsupported component kinds, and the source fields with their code tables where the table is a plain list (WR-04 of the review). It holds a list of the areas that must exist, so that a lost area fails (WR-05). For `cli.plugin.<verb>` it looks for `/claude:plugin <verb>` in the scenario (WR-02). It adds no other rule.
- **D-CPL2-14 (one MCP implementation):** A row about MCP says in its note when its scenarios prove it under one MCP implementation only (IN-03 of the review).
- **D-CPL2-04 (limits):** Each limit has one reason: a gap that a second reader confirmed, a decision that the maintainer confirmed, or a requirement. A limit that can be closed and has no requirement names PLDG-07.
- **D-CPL2-05 (not applicable, and declines that nobody confirmed):** Such a row is `open` with PLDG-09, and the note gives the proposed state and reason. PLDG-09 covers a decline that rests on an unreviewed decision too.
- **D-CPL2-06 (tools):** Rows about Claude Code tools that Pi lacks are `deferred` under D-CPL-03, and language servers and themes `declined` under D-CPL-02. Neither is a gap (D-CPL1-09).
- **D-CPL2-07 (gaps):** A row is a `gap` only after the second reading, and only when no public API lets the extension carry or build the capability. A route makes it `open`. After the readings in `02-GAP-REVIEW.md` and `01-GAP-REVIEW.md`, only three limits are left with no public interface: more than 16 agents at once in a workflow (N-32), and the lines and the colors that pi-subagents draws itself (T-02, AF-27). Every gap row of the research that neither file names follows its event or feature, and the planner checks each one.
- **D-CPL2-15 (advice against building):** The readers advise to defer 23 rows and to decline 10. These rows are `open` with PLDG-09, and the note gives the advice. The maintainer has the list (Q9).
- **D-CPL2-08 (disagreements):** Where two research files differ, the code is read again, and `02-DISAGREEMENTS.md` holds the reading.
- **D-CPL2-09 (the map):** A JSON file in the phase folder maps each research id to its ledger ids. The plan checks that the map is complete; no gate for it is committed.
- **D-CPL2-10 (documents):** Only wrong claims change. The state columns stay until Phase 24.
- **D-CPL2-11 (new requirements):** A buildable row with no requirement gets one in the area where it fits, and the maintainer gets the list.

### Order of work

1. The frame: the rules of the gate (D-CPL2-13), id rule, name check for behavior rows, label of `open`, PLDG-10, the map, and one small area as the tracer.
2. The areas, at most three worktrees at once. Each plan writes its own `parity/<area>.json`, page, scenarios, and its part of the map. The index conflicts at each merge: the orchestrator renders it again.
3. The documents (PLDG-06).
4. The completeness check and the list for the maintainer.

### Claude's Discretion

- The split into area files (each below 64 KB), and the wording of the sentences.

### Deferred Ideas (OUT OF SCOPE)

## Deferred Ideas

- The extractors and their comparison with the ids: Phase 3.

## Requirements that this phase added

PLDG-10, PHIO-11, PHRN-11, PHRN-12, PMCP-07 to PMCP-12, and PWFL-05 are new, because the second readings found buildable rows that no requirement held (D-CPL2-11). More rows joined existing requirements. PLDG-09 now also covers what the milestone leaves out.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
| --- | --- | --- |
| PLDG-03 | The ledger holds every row of the three FEATURES files and of STACK.md. Where two of them disagree on a state, the row is checked in the code again and holds one state. | `02-ROWS.json` (the seed and the map), `02-DISAGREEMENTS.md`, the areas and waves below |
| PLDG-06 | Each claim in the project's documents that the research found wrong is corrected or removed, and a Pi or companion gap that a document names is one that the ledger holds. | `02-DOC-CLAIMS.md` |
</phase_requirements>

## Summary

The phase is about 1,300 rows of data, not code. A script turned the research into a seed: 1,223 research ids (1,121 rows, 57 aliases, 45 verdicts of STACK.md) become **1,334 ledger rows in 18 areas**. 35 of them stand already. The proposed states are 644 open, 507 shipped, 94 shipped with a limit, 56 deferred, 33 declined, and **no gap at all**. Only three future limits rest on a gap (N-32, T-02, AF-27).

The slow part is evidence. 586 rows claim that something works and have no row yet. For 254 the research cites a scenario by its line, for 293 only a word search found one, and for 39 neither did. Nobody read these scenarios for this seed. An executor must read each one before a row cites it.

The second large part is the documents: 84 wrong claims at 219 places, and 82 more lines that use the word "gap" for something that the ledger will not call a gap.

**Primary recommendation:** Give each area to one executor with `02-ROWS.json` as its input, land the strict rules of the gate in two steps (states first, completeness last), and correct the documents after the areas.

## The files of this research

| File | What it holds |
| --- | --- |
| `02-ROWS.json` | The seed. `rows` by research id, `names` for extracted names with no research row, `ledger` by ledger id. `fields` explains each field, and `guessed` marks what a script filled in by words. It can become the map of D-CPL2-09 |
| `02-DISAGREEMENTS.md` | 40 disagreements with the reading that settles each (21 read again, 10 from the second readings, 9 from decisions) |
| `02-DOC-CLAIMS.md` | The checklist for PLDG-06, with current lines |
| `02-MAINTAINER-LIST.md` | 9 declines and 3 limits whose decision the gate refuses |

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
| --- | --- | --- | --- |
| The state of a capability | `parity/<area>.json` (data) | - | The only source (D-CPL1-06) |
| The pages | `scripts/parity-pages.mjs` | `docs/parity/` | Generated, never edited |
| The rules for a row | `scripts/check-parity-ledger.mjs` | `scripts/parity-evidence.mjs` | The gate only reads |
| Proof that a capability works | `features/` | `cucumber.json` | A row cites a scenario |
| The words for users | `docs/*.md` | code comments | Must agree with the ledger |

## Standard Stack

No new package. The scripts use Node, `typebox`, `typescript`, and the Gherkin parser of cucumber, which the project already has. JSON is formatted by the prettier of the project.

## Package Legitimacy Audit

Not needed. This phase installs no package.

## Areas

The last three columns count the rows that claim to work: a scenario that the research cites, one that only a word search found, and none.

| Area | Rows | Shipped | With a limit | Open | Deferred | Declined | Cited | Searched | None |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `agents` | 76 | 28 | 6 | 38 | 4 | 0 | 18 | 14 | 2 |
| `commands` | 67 | 20 | 3 | 43 | 0 | 1 | 0 | 23 | 0 |
| `hook-events` (35 stand) | 41 | 14 | 1 | 24 | 2 | 0 | 0 | 0 | 0 |
| `hook-handlers` | 98 | 58 | 11 | 29 | 0 | 0 | 32 | 36 | 1 |
| `hook-input` | 100 | 70 | 8 | 21 | 0 | 1 | 25 | 48 | 5 |
| `hook-input-other-events` | 97 | 0 | 0 | 85 | 12 | 0 | 0 | 0 | 0 |
| `hook-matchers` | 61 | 30 | 3 | 24 | 4 | 0 | 19 | 13 | 1 |
| `hook-output` | 95 | 40 | 1 | 54 | 0 | 0 | 23 | 13 | 5 |
| `hook-running` | 76 | 36 | 2 | 35 | 2 | 1 | 25 | 12 | 1 |
| `hook-tool-names` | 87 | 11 | 0 | 46 | 28 | 2 | 3 | 6 | 2 |
| `manifest` | 59 | 23 | 2 | 32 | 0 | 2 | 15 | 10 | 0 |
| `marketplaces` | 94 | 36 | 6 | 51 | 0 | 1 | 7 | 35 | 0 |
| `mcp-servers` | 59 | 22 | 12 | 23 | 1 | 1 | 8 | 25 | 1 |
| `plugin-components` | 46 | 12 | 15 | 14 | 0 | 5 | 4 | 21 | 2 |
| `settings-and-variables` | 92 | 11 | 9 | 53 | 1 | 18 | 6 | 3 | 11 |
| `skill-and-command-fields` | 66 | 41 | 1 | 24 | 0 | 0 | 41 | 1 | 0 |
| `skills` | 62 | 31 | 1 | 27 | 2 | 1 | 22 | 10 | 0 |
| `workflows` | 58 | 24 | 13 | 21 | 0 | 0 | 6 | 23 | 8 |

I built each file in a scratch folder from the seed, with a sentence of usual length for each row. The largest was 49 KB (`hook-input`), and its page 35 KB. The limit is 64 KB. Real notes can be longer, so an executor splits an area when its JSON passes 58 KB.

## Wave order

| Wave | Plans (at most three) | Why here |
| --- | --- | --- |
| 1 | Frame and tracer: rules of the gate, label of `open`, `plugin-components` | Small, and it has rows in four states: shipped, with a limit, open, and declined |
| 2 | `hook-input`, `manifest`, `skills` | One large hook area beside two smaller ones |
| 3 | `hook-handlers`, `mcp-servers`, `commands` | |
| 4 | `hook-output`, `marketplaces`, `agents` | |
| 5 | `hook-running`, `workflows`, `skill-and-command-fields` | |
| 6 | `hook-input-other-events`, `settings-and-variables`, `hook-tool-names` | Mostly open rows, so little evidence work |
| 7 | `hook-matchers` with the six new ids of `hook-events`, and the documents outside hooks | |
| 8 | The documents about hooks, code comments, scenario titles | After every plan that cites a title |
| 9 | Completeness: area list, "every name has a row", the map, the list for the maintainer | The gate can only ask for all areas when all exist |

At most two hook plans run at once, because new hook scenarios touch the same step modules.

## Gap rows of the research

The research marks 141 rows as a gap. The second readings name 109 of them. The other **32** follow a decision, so every gap row has an answer and none waits for a reading:

- **deferred, D-CPL-03 (D-CPL2-06):** IF-08, IF-14, IF-22, TN-17, TN-25 to TN-28, TN-30 to TN-32, TN-35 to TN-54 (31 rows)
- **declined, D-CPL-02:** TN-29 (`LSP`)

`CONTEXT.md` and the task expected about 90 rows. The number is smaller, because `02-GAP-REVIEW.md` lists 88 rows itself and `01-GAP-REVIEW.md` names the rows that follow its events.

## Changes of the gate (D-CPL2-13)

`readCodeTable` accepts only a list of texts under `as const`, `satisfies`, `new Set(...)`, or `Object.freeze(...)`, and throws for every other form [VERIFIED: scripts/parity-evidence.mjs:350-383, "is not a plain list of texts, so the gate cannot read it"]. I ran it on each table.

| Table | Form | Rule that is right |
| --- | --- | --- |
| `RUNNABLE_HANDLER_TYPES` [VERIFIED: domain/components/hooks/handler-types.ts:47-53, `"command", "http", "mcp_tool", "prompt", "agent"`] | readable | `hook.type.<type>` is shipped exactly when the table has the type |
| `CLAUDE_HANDLER_TYPES` [VERIFIED: handler-types.ts:20, `["command", "http", "mcp_tool", "prompt", "agent"] as const`] | readable | Each type has a row |
| `UNSUPPORTED_COMPONENT_KINDS` [VERIFIED: domain/unsupported-components.ts:42-52, `"lspServers", "monitors", "themes", "outputStyles", "channels", "settings", "syntaxHighlighting", "mod", "binaries"`] | readable | Each kind has a row that is not shipped. Look for `manifest.plugin.<kind>`, then `manifest.plugin.experimental.<kind>` (`monitors`, `themes`). `mod` needs a fixed name: `plugin.behavior.mods` |
| `SUPPORTED_SOURCE_FIELDS` [VERIFIED: bridges/agents/convert.ts:50-62, `"name", "description", "when_to_use", "when-to-use", "model", "tools", "disallowedTools", "thinking", "effort", "skills", "background"`] | readable | One direction only: a shipped `frontmatter.agent.<field>` with no further part is in the table. One exception: `memory`, which `agentMemory` reads apart from the table |
| `UNHONORED_FIELDS` [VERIFIED: domain/invocation-frontmatter.ts:13-16, an object with `skill` and `command`] | throws | Not practical without a change of the code. Leave it out |
| `EVENT_HANDLER_TYPES` (handler-types.ts:28-44) | throws | A record. Leave it out |

The other direction for `SUPPORTED_SOURCE_FIELDS` is wrong: `model` is in the table and its row is open (PMDL-04), and `when_to_use`, `when-to-use`, and `thinking` are no agent fields of Claude Code.

**Form:** turn `eventProblems` (scripts/check-parity-ledger.mjs:219-253) into one function over a list of `{ prefix, known, shipped }`. Compare only the first part after the prefix, because `hook.type.agent.SubagentStop` and `hook.type.mcp_tool.builtin-mcp` are open parts of shipped types.

**Two steps.** The rule about states can land in wave 1, because a missing row is no error for it. "Each name has a row" and the list of areas (WR-05) must land in wave 9. In wave 1 they make every commit fail until all areas exist, and three plans at once would all edit the list.

**`cli.plugin.<verb>` (WR-02):** look for `/claude:plugin <verb>`, with the dots as spaces (`cli.plugin.marketplace.add`). An option such as `cli.plugin.install.scope` keeps the usual check on its last part, because its command alone proves nothing about the option. The seed has 54 ids under `cli.plugin.`. The bare id `cli.plugin.install` matches 2,261 of 2,896 scenarios, so this check still judges nothing there.

**`*.behavior.*` (D-CPL2-02):** 305 ids. `namesToHold` (lines 89-94) is the one place to change.

**Label of `open` (D-CPL2-03):** today "Not built yet" and "The extension does not do this yet." [VERIFIED: scripts/parity-pages.mjs:7-10]. That is wrong for PLDG-10 rows and for the proposed declines. Use "Open" and "This is not built, or nothing proves it, or it waits for a decision. The row names the requirement that will close it."

## Architecture Patterns

### System Architecture Diagram

```text
02-ROWS.json --> executor reads the scenario, the code, the page of Claude Code
                    |                         |
                    v                         v
          parity/<area>.json        features/*.feature (only when missing)
                    |                         |
                    +----> check:parity <-----+---- PROJECT.md, REQUIREMENTS.md, code tables
                    |
                    v
             parity:render --> docs/parity/<area>.md + README.md
```

### Pattern: one row

1. Take the entry of the ledger id in `ledger`, then the entry of its research row in `rows`.
2. Read the capability in the research file, and write it as one plain sentence.
3. For a row that works, read each cited scenario. Ask: does it fail when this capability breaks? If not, search by behavior.
4. No scenario: write one, or make the row `open` with PLDG-10.
5. Add `claudeCode` and `source`, sort by id, run `npm run parity:render` and `npm run check:parity`.

### Pattern: a row that follows another

22 ledger rows stand for several research rows. `heldBy` names the research row that gives the state.

### Anti-Patterns to Avoid

- **Copying a candidate into a row.** The search matched words. For `hook.handler.<type>.type` all five lists are the same three wrong scenarios.
- **Copying the limit texts as they are.** 23 limits have no owner, and the script gave them PLDG-07. `guessed` holds `limits` there.
- **A scenario that only holds the word.** The gate accepts it. The reader does not.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
| --- | --- | --- | --- |
| Checking the seed | A second checker | `node scripts/check-parity-ledger.mjs --root <folder>` on a scratch folder with links to the repository | It is the real gate |
| Pages | Hand edits | `npm run parity:render` | The gate compares each letter |
| Finding a decision's status | Reading by eye | The gate | It refuses 648 of 939 IDs |

## Common Pitfalls

### Pitfall 1: The index conflicts at each merge
`docs/parity/README.md` holds the counts of every area, so three plans at once always conflict there. Take either side, run `npm run parity:render`, and commit. Never merge the table by hand.

### Pitfall 2: A file above 64 KB
The hook `check-added-large-files` refuses it. It leaves out `.planning/`, so `02-ROWS.json` (about 860 KB) passes.

### Pitfall 3: The order of ids
The gate compares with `<` of JavaScript, so capital letters come first and `$` before them. Sort with a script, not with an editor.

### Pitfall 4: A title changes after a row cites it
Five scenario titles are wrong claims (`02-DOC-CLAIMS.md`). Change them in wave 8, in one commit with the rows that cite them.

### Pitfall 5: Formatters
prettier formats `parity/*.json`. mdformat and markdownlint leave out `docs/parity/` and `.planning/`. A generated page must not be formatted by hand.

### Pitfall 6: The cost of a new scenario
39 rows start with no scenario, and more will follow when a candidate turns out wrong. Set a limit for each plan (for example, five new scenarios that need no new step). Past it, use PLDG-10.

### Pitfall 7: Text rules of a row
One line, no `\|`, no em dash. A source URL has no space and no parentheses.

### Pitfall 8: Criterion 4 of the phase is larger than the list of claims
Our pages use the word "gap" on 115 lines, and the ledger will have no gap row. `02-DOC-CLAIMS.md` lists the 82 lines that no claim covers.

## Code Examples

```js
// Source: scripts/check-parity-ledger.mjs:88-94, with D-CPL2-02 added
function namesToHold(id) {
  if (id.split(".")[1] === "behavior") {
    return [];
  }

  const { event, part } = EVENT_ID.exec(id)?.groups ?? {};
  const name = id.split(".").at(-1);

  return part === undefined ? [name] : [event, name];
}
```

With an empty list, `names.every(...)` is true for each cited scenario, so the check still demands one that exists and runs. I did not run this change.

## State of the Art

| Old | Now | Impact |
| --- | --- | --- |
| A gap of Pi is a reason | A gap is one only when no public API lets us build it (D-CPL1-09) | No `gap` row is left |
| Pages hold the state | The ledger holds it (D-CPL1-06) | Pages must stop naming gaps |

## Project Constraints (from CLAUDE.md)

- Branch, no commit on `main`, no `--no-verify`, no rebase. Commit messages follow `.agents/skills/committing/SKILL.md`.
- Each plan's `SUMMARY.md` has a section `## Threat Flags`.
- A commit of a build input runs `npm run check:commit`. `parity/**`, `docs/parity/**`, and `features/**` are build inputs.
- After a wave merges: `npm run check:merge`. At the end of the phase: `npm run check`. While you work: only the focused scenarios.
- New scenarios follow the `cucumber` skill, documents the `simple-english` skill, scripts and code the `typescript-style` skill.
- `docs/output-catalog.md` and unit tests stand behind each text that a user sees (NFR-6: 100% direct coverage).
- A changed constraint in `.planning/PROJECT.md` carries the ID of its decision. Decision rows are not rewritten.

## Contradictions with locked decisions

1. **D-CPL2-15** says that all 33 rows with advice are `open` with PLDG-09. Nine of them stand under **PHEV-16** (or another requirement) in `REQUIREMENTS.md`: IE-49, IE-81, OH-24, OH-41, NT-07, NT-08, NT-11, NT-12, NT-13. The seed keeps PHEV-16, with the advice in the note.
2. **Ten of the 33 work already, with a limit** (AR-13, IE-14, IE-49, N-23, P-34, P-45, W-05, W-22, W-31, W-40). `open` would be a false state for them. The seed proposes `shipped-with-limit`, and the limit names the requirement. This also fits D-CPL2-04.
3. **PHEV-16 lists TN-33 and TN-34**, two tools. D-CPL2-06 defers tools. The seed keeps PHEV-16, because the requirement names them.
4. **D-CPL2-01 names families, and 21 more are needed** for names that Claude Code has and no extractor gives, such as `hook.tool`, `hook.env`, `hook.exit`, `mcp.field`, `workflow.agent`, `setting.key`, `env.var`, and `cli.option`. The extractor's 18 names under `sdk.agent.*` have no family in the decision, and the seed leaves them out.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
| --- | --- | --- | --- |
| A1 | [ASSUMED] The states "shipped" of the research are right where the research cites no line | Areas | A row turns `open` when its executor looks |
| A2 | [ASSUMED] The findings of the second readings hold. I did not repeat their trials | Gap rows, claims | A row or a corrected text is wrong |
| A3 | [ASSUMED] The 23 limits with no owner can be closed (PLDG-07) | Anti-patterns | The limit needs a decision instead |
| A4 | [ASSUMED] The words in the 305 behavior ids are good names | Areas | An id never changes later, so check them before the first commit |

## Open Questions (RESOLVED)

D-CPL2-16 settles questions 1, 2, and 5, and D-CPL2-18 settles questions 3 and 4, each as recommended.

1. **Do the nine PHEV-16 rows and the ten working rows keep the seed's state?** Recommended: yes. The page would otherwise say something false.
2. **Do the names under `sdk.agent.*` get rows?** Recommended: no, not in this phase. They are options of the SDK and not fields of a plugin. Phase 3 leaves the family out of its comparison, with that reason.
3. **What happens to wrong claims in dated reports (`docs/research/`, `docs/prd/`)?** Recommended: one line at the top of each file that points to the ledger. The text stays, because it says what was true on its date.
4. **Is a decision row with a wrong reason part of PLDG-06?** Recommended: no. The maintainer gets the list (Q10).
5. **IF-02 (a blank `if`) needs a probe of Claude Code** (HOOKIFBLANK-01). The research calls it shipped. Recommended: `open` with PLDG-10 until the probe, unless a scenario settles it.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
| --- | --- | --- | --- | --- |
| Node | the gate and the scripts | yes | 24.24.0 | - |
| prettier of the project | JSON | yes | from `node_modules` | - |
| Companion packages | new scenarios | yes, in `node_modules/.cache/optional-peers` | the floors | - |
| Network, Claude Code | nothing in this phase | not needed | - | - |

## Validation Architecture

### Test Framework

| Property | Value |
| --- | --- |
| Framework | the parity gate (`scripts/check-parity-ledger.mjs`), cucumber-js for scenarios |
| Config file | `cucumber.json` |
| Quick run command | `npm run check:parity` |
| Full suite command | `npm run check` |

### Phase Requirements -> Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
| --- | --- | --- | --- | --- |
| PLDG-03 | Each row has one valid state and real evidence | gate | `npm run check:parity` | yes |
| PLDG-03 | Each research id has its ledger rows | script of the last plan, not committed (D-CPL2-09) | compare `02-ROWS.json` with `parity/*.json` | no, wave 9 |
| PLDG-03 | A cited scenario proves its row | reading | none. The gate cannot prove it (D-CPL1-05) | manual |
| PLDG-06 | No listed claim is left | search for the words of each claim | `grep` with the words of `02-DOC-CLAIMS.md` | no, wave 8 |
| PLDG-06 | No page names a gap that the ledger lacks | search | `grep -nE "(Pi|capability|companion) gap" docs/*.md` | yes, the command is enough |

### Sampling Rate

- **Per commit:** `npm run check:parity`, and the hook's `check:commit`. For a new scenario, only its file.
- **Per wave merge:** render the index, then `npm run check:merge`.
- **Phase gate:** `npm run check` is green. A second reader opens at least ten shipped rows of each area against their scenarios.

### Wave 0 Gaps

None. The gate and the cucumber harness exist. A gate change gets no committed test with planted errors: the project keeps the run over the real tree as its only committed proof, so plant an error by hand in a scratch folder.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
| --- | --- | --- |
| V2, V3, V4 | no | No sign-in, session, or access right |
| V5 Input Validation | yes | `rowProblems` checks each row with typebox |
| V6 Cryptography | no | - |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
| --- | --- | --- |
| Text of a row becomes Markdown or HTML in a page | Tampering | `literal` escapes it, and a pipe is escaped in each cell (scripts/parity-pages.mjs:35-58). Do not add a field that skips `prose` |
| A source link that points somewhere harmful | Spoofing | The gate accepts `https://`, SDK, and binary forms only. A reviewer looks at the host |
| A secret or a user's path in a capability or a note | Information disclosure | trufflehog runs at the commit. Write `~`, never a home folder |
| A script that reaches the network | - | The gate reads files only. Keep it so |

## Sources

### Primary (HIGH confidence)

- `scripts/check-parity-ledger.mjs`, `scripts/parity-evidence.mjs`, `scripts/parity-pages.mjs`, and the code tables above, read in this session
- `parity/hook-events.json`, `.planning/REQUIREMENTS.md`, `.planning/PROJECT.md`, `02-CONTEXT.md`
- The installed Pi 1.11.0, pi-subagents 0.91.0, pi-mcp-adapter 7.0.1, and pi-dynamic-workflows 3.15.0 (for `02-DISAGREEMENTS.md`)

### Secondary (MEDIUM confidence)

- The three FEATURES files, STACK.md, ARCHITECTURE.md, `01-GAP-REVIEW.md`, and the three `02-GAP-REVIEW-*.md` files

### Tertiary (LOW confidence)

- The candidates of the word search in `02-ROWS.json`

## Metadata

**What I checked by running it:** the ids are unique and fit the pattern; every id in the tables of the four research files has an entry; each cited scenario and each requirement exists; each place in `02-DOC-CLAIMS.md` holds its words. I ran the real gate on a scratch folder with the whole seed. It reported 189 findings, all about evidence: 152 rows whose cited scenarios do not hold the name, and 37 rows with no scenario. Of the 152, 150 are `*.behavior.*` ids, which D-CPL2-02 frees from this check. It found no wrong shape, no refused decision, and no unknown requirement. I ran no behavioral test and no `npm run check`.

**Research date:** 2026-12-26
**Valid until:** the next release of Claude Code, or the first edit of a listed document (line numbers)
