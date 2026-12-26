---
phase: 01-the-ledger-and-its-gate
reviewed: 2026-12-26T07:35:00Z
depth: standard
files_reviewed: 10
files_reviewed_list:
  - .github/workflows/ci.yml
  - .github/workflows/lint.yml
  - .pre-commit-config.yaml
  - package.json
  - parity/hook-events.json
  - scripts/check-parity-ledger.mjs
  - scripts/parity-evidence.mjs
  - scripts/parity-ledger.mjs
  - scripts/parity-pages.mjs
  - scripts/render-parity-ledger.mjs
findings:
  critical: 2
  warning: 9
  info: 4
  total: 15
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-26T07:35:00Z
**Depth:** standard
**Files Reviewed:** 10
**Status:** issues_found

## Summary

I found no false row in today's ledger: the gate passes on the real tree. I also compared each shipped row with the titles of its scenarios, and found no mismatch. I did not read the scenario steps against each capability. The four files `ci.yml`, `lint.yml`, `.pre-commit-config.yaml`, and `package.json` agree with D-CPL1-07.

The faults are in what the gate accepts. The decision reader fails open in two ways, although D-CPL1-03 says that it fails closed (CR-01, CR-02). Both can turn a decision that does not stand into evidence for a `declined`, `deferred`, or `not-applicable` row, and Phase 2 adds many of those. The other findings are smaller false passes, and places where the scripts fit only the 35 hook events.

**How the findings were proved.** Each trial ran in a scratch copy (features, parity, docs, scripts, `domain/`, `package.json`, `PROJECT.md`, `REQUIREMENTS.md`). The driver planted one fault, rendered the pages, and ran the gate. "Exit 0" below means that the gate passed with the fault in place. A finding says so when no trial backs a part of it.

**Where the scripts only work for the 35 hook events:**

| Part | What happens with Phase 2 rows | Finding |
| --- | --- | --- |
| Name check | Reads only the last part of the id. For `hook.input.<Event>.<field>` nothing checks the event, and for `name` or `install` nearly every scenario passes | WR-02 |
| Id pattern | Refuses `manifest.userConfig.<field>` | WR-03 |
| Event rule | Refuses `hook.event.InstructionsLoaded.<reason>`, a row that D-CPL1-06 plans | WR-03 |
| Code comparison and "has no row" | Exist for `hook.event.*` only | WR-04 |
| Loss of an area | An area file that disappears with its page is not noticed | WR-05 |
| File size | About 130 rows of today's size reach the 64 KB limit of the commit hook | IN-01 |

I read the necessity rubric and the CI/CD rubric. Neither gives a finding for the changed lines.

## Critical Issues

### CR-01: The gate accepts a decision whose own words say that it does not stand

**File:** `scripts/parity-evidence.mjs:147`, `:164-173`, `:213-233`
**Issue:** D-CPL1-03 says that the reader fails closed: it refuses "Superseded" and "Reversed", and it refuses a wording that it does not know. Three parts of the reader do the opposite.

1. `STATUS` takes any text after the mark (`(?<tail>[.;].*)?`), and `isApproved(detail)` needs only one good clause. Whatever else stands there is ignored unless one of a few words matches.
2. `originNote` skips the word between the ID and the parenthesis and never tests it.
3. When `originNote` finds no parenthesis in the forms that it knows, it returns `""`. `originProblem("")` then reads as "approved".

Each line below is a planted decision that a `declined` row cites. All gave exit 0:

| First cell | Last cell |
| --- | --- |
| `**ZZ-1:** x` | `✓ Good. The maintainer rejected this on 2026-12-25` |
| `**ZZ-1:** x` | `-- Locked. Has not been confirmed by the maintainer` |
| `**ZZ-1:** x` | `-- Locked. Has not been reviewed` |
| `**ZZ-1:** x` | `-- Locked. To be confirmed` |
| `**ZZ-1:** x` | `-- Locked (user review 2026-11-06, rejected)` |
| `**ZZ-1:** x` | `-- Locked (maintainer decision 2026-12-24). Replaced by D-X 2026-12-25` |
| `**ZZ-1 superseded (2026-12-01):** x` | `✓ Good` |
| `**ZZ-1 amended twice (settled autonomously):** x` | `✓ Good` |
| `**ZZ-1: a title (settled autonomously)** x` | `✓ Good` |
| `**ZZ-1: settled autonomously, pending review.** x` | `✓ Good` |

"The maintainer has not confirmed it" is refused, but "has not been confirmed" is not, because `WAITS` allows only `yet` between `not` and the verb.

On the real tree, the skipped word hides `reversed` in `D-PL8-07 reversed (...)` (`PROJECT.md:2678`) and `D-PL9-08 reversed (...)` (`:2697`). There the text states the new rule, so they may be meant to stand. The gate does not say that it made that choice.

**Fix:** Make the unknown case a refusal. I counted the effect on the real table:

- Accept only an empty tail, `.`, or a tail that starts with `. Amended`. This newly refuses two rows, D-07-11 (`; bump still to offer`) and D-08-07 (`; ROOTKEY-01 carried`).
- Test the word after the ID with `ENDED`. This newly refuses D-PL8-07 and D-PL9-08, or they get a clearer first cell.
- Let `WAITS` take `been`, and add `to be confirmed`, `rejected`, `revoked`, and `replaced by`. This changes no row.
- When a plain status has no readable note, search the title of the first cell for the words of `AGENT` and `WAITS`. Only three accepted rows are in this case today (D-12-03, SC-1, MURL-02).

```js
const TAIL = /^(?:\.|\. Amended .*)?$/;
const WAITS =
  /\bpending\b|\bawait(?:s|ing)\b|\bun(?:confirmed|reviewed|approved)\b|\bnot (?:yet )?(?:been )?(?:confirmed|reviewed|approved)\b|\bto be (?:confirmed|reviewed|approved)\b|\bwithout (?:the )?(?:maintainer|user)\b/i;
// in decisionProblem, after `parts` is known:
if (!TAIL.test(tail)) {
  return unknownStatus(status);
}
```

### CR-02: A decision row that the reader cannot read is skipped, so a reversal goes unseen

**File:** `scripts/parity-evidence.mjs:105-107`, `:125-142`, `:242-261`
**Issue:** `readDecisions` drops a row when `LEADING_IDS` does not match, and it reports nothing. The floor of 100 does not help, because the table holds 930 IDs. For most rows a lost ID is loud: the row that cites it is refused. For the rule "a decision ID that stands in two rows is refused" it is silent. The second row is the one that says the first no longer holds.

I added a second row for D-CPL-03, the decision of two real ledger rows, with the last cell `Superseded`. The gate gave exit 0 for each of these first cells:

- `**D-CPL-03** (superseded by D-X 2026-12-27): build the tasks`, a very natural form: the bold text closes right after the ID
- `` **`D-CPL-03`: superseded** ``
- `**D-CPL-03, superseded (2026-12-27):** build the tasks`
- `**Reversal of D-CPL-03:** build the tasks`

As a control, `**D-CPL-03: superseded** build` is found and refused as a second row.

**Fix:** Let an ID end before `*`, `` ` ``, `,`, or `)` too. Then throw when a table row holds an ID before its first `:` or `(` and the reader took no ID from it. No row of today's table is in that case, so the rule costs nothing now.

```js
const lead = (cells[0] ?? "").split(/[:(]/)[0];
if (cells.length > 0 && ids.length === 0 && /\bD-[A-Z0-9][A-Za-z0-9-]*/.test(lead)) {
  throw new Error(`${DECISIONS_FILE}:${index + 1}: the reader cannot read the decision ID`);
}
```

## Warnings

### WR-01: `npm run check:parity --closed` passes without the closed check

**File:** `scripts/check-parity-ledger.mjs:264-283`, `package.json:100`
**Issue:** Without the extra `--`, npm keeps `--closed` for itself. The gate then runs in its ordinary form and exits 0, while 19 findings are open. With `--silent` nothing at all is printed; without it, npm prints a warning about an unknown option. `STACK.md` documents the right form, but this command decides whether a milestone is closed, and the wrong form looks like success.

| Command | Exit |
| --- | --- |
| `npm run check:parity --closed` | 0 |
| `npm run --silent check:parity --closed` | 0, no output |
| `npm run check:parity -- --closed` | 1, 19 findings |

**Fix:** Add a script of its own, `"check:parity:closed": "node scripts/check-parity-ledger.mjs --closed"`, and name it in the documents. Also print a success line that names the mode whenever `--closed` is set, with or without `CI`.

### WR-02: The name check proves almost nothing for the next id families

**File:** `scripts/check-parity-ledger.mjs:69-78`, `:95-98`
**Issue:** D-CPL1-05 settles that the last part of the id is compared. For an event name that works. For the next families there are two holes.

1. **The event of a field is not checked.** A `shipped` row `hook.input.TeammateIdle.reason` that cites a scenario about `SessionEnd` gave exit 0. `TeammateIdle` is not even admitted by the code. The script knows both facts and uses neither.
2. **A one-word name in lower case is an ordinary word.** The comment on `holdsName` gives that as the reason to leave out the lower-case form of `Stop`. For `name` or `install`, the name itself is such a word. `manifest.plugin.name` and `manifest.plugin.version` both passed with a scenario about an MCP result alias.

Scenarios, of 2,896, that hold the name:

| Name | Scenarios | Name | Scenarios |
| --- | --- | --- | --- |
| `name` | 2,827 | `model` | 1,240 |
| `source` | 2,807 | `command` | 1,091 |
| `version` | 2,520 | `path` | 1,033 |
| `install` | 2,312 | `url` | 543 |

**Fix:** Keep the rule and add two that need no judgement:

- For `hook.input.<Event>.*` and `hook.output.<Event>.*`, a cited scenario also names the event, and a shipped row needs an event that `ADMITTED_EVENT_NAMES` holds. `*` and `async` are free.
- For `cli.plugin.<verb>`, look for `/claude:plugin <verb>`.

For the short names that are left, say in the header of the script that the check does not judge them. Today the header says that the check "catches a citation of an unrelated scenario".

### WR-03: The id rules refuse rows that the design plans

**File:** `scripts/parity-ledger.mjs:62`, `scripts/check-parity-ledger.mjs:196-219`
**Issue:** Two refusals. Both are loud, but both stop Phase 2.

- The second part of an id takes only `[a-z]+`. The research plans `manifest.userConfig.*` (10 fields). `manifest.userConfig.min` gives "is not an id". The family `behavior.<kebab-case>` has two parts, and `behavior.hook-dedup` is refused in the same way.
- D-CPL1-06 says that a part of an event with another state, such as a load reason of `InstructionsLoaded`, gets a row of its own in Phase 2. `hook.event.InstructionsLoaded.compact` gives "is no event of CLAUDE_HOOK_EVENTS in the code", because `eventProblems` takes everything after `hook.event.` as the name of the event.

**Fix:** Allow `[a-z][A-Za-z0-9-]*` for the second part, and let two parts be enough. In `eventProblems`, treat only an id with exactly three parts as the row of an event. For a longer id, check that the third part is a known event. A sub-row that is `shipped` also needs that event to be admitted.

### WR-04: Only the hook events are compared with the code

**File:** `scripts/check-parity-ledger.mjs:189-227`
**Issue:** "Every known name has a row" and "shipped if and only if the code has it" hold only for `hook.event.*`. A planted `hook.type.http` row with the state `open` gave exit 0, although `RUNNABLE_HANDLER_TYPES` holds `http`. The header says "the tables of the code agree with it", which a reader of the Phase 2 pages will take for every area. D-CPL1-07 names only the two event tables, so this is a limit for Phase 2 and no departure.

**Fix:** Turn `eventProblems` into one function over a list of `{ prefix, known, shipped }`. `readCodeTable` already reads `RUNNABLE_HANDLER_TYPES`, `UNSUPPORTED_COMPONENT_KINDS`, and `SUPPORTED_SOURCE_FIELDS` as they stand (tried). It throws on `UNHONORED_FIELDS`, which is no plain list. Until then, name the event tables in the header.

### WR-05: The ledger itself has no floor

**File:** `scripts/parity-ledger.mjs:173-189`
**Issue:** D-CPL1-07 gives each reader a floor. The reader of the ledger has only "at least one file", and nothing notices lost rows outside `hook.event.*`.

- An area file that is deleted together with its page gave exit 0. A bad merge of 15 area files can do that.
- A file with another ending is ignored. `parity/skills.jsonc` with the content `{ broken` gave exit 0.

**Fix:** Refuse every entry under `parity/` that is not `<name>.json`, instead of filtering first. For lost areas, hold a list of the expected areas in the script, or a floor for the number of rows that Phase 2 sets.

### WR-06: A requirement that is checked off can still carry an open row

**File:** `scripts/parity-evidence.mjs:272-278`
**Issue:** `readRequirements` puts the matches into a `Map`, so the last line with an ID wins in silence. It also reads lines inside an HTML comment, and it does not see a list item that starts with `*`. These two trials gave exit 0, although PHEV-05 was checked off:

- `- [x] **PHEV-05**: ...` followed by a second line `- [ ] **PHEV-05**: ...`
- `* [x] **PHEV-05**: ...`, with an old `- [ ] **PHEV-05**: ...` in a comment below it

The reader of the decisions refuses an ID that stands twice. This one should too. D-CPL1-04 exists because parity-gaps closed 42 of 42 requirements with gaps left.

**Fix:** Collect the marks of each ID in a list, as `readDecisions` does, and give a finding when an ID stands more than once. Remove `<!-- ... -->` before the match.

### WR-07: A cited scenario can be one that never runs

**File:** `scripts/parity-evidence.mjs:47-62`
**Issue:** `collectScenarios` takes each scenario of the syntax tree, whether cucumber would run it or not. Three planted citations gave exit 0:

- a scenario with no steps
- a Scenario Outline whose Examples table has a header and no rows, so cucumber has no case to run
- a scenario with both `@builtin-only` and `@adapter-only`, which the tag expressions of `cucumber.json` leave out of every profile

`check:features` does not catch the first two: it passed with both in place. I did not try the third one there. The page then says "the behavioral scenarios of the row run it".

**Fix:** Leave out a scenario with no steps of its own, and an outline without a body row. The clean way is `compile` of `@cucumber/gherkin`, which gives the cases that cucumber runs. Keep the scenarios that have at least one case with steps, and check their tags against the profiles.

### WR-08: The pages lose or break text that a row holds

**File:** `scripts/parity-pages.mjs:35-37`, `:70-80`
**Issue:** `literal` protects only the titles of scenarios. `capability`, `note`, `why`, `limits`, and `gaps` go through `cell`, which only replaces `|`. I rendered planted rows and read the page with `marked`:

- `Installs <plugin>@<marketplace> at once.` puts raw `<plugin>` and `<marketplace>` tags into the page. A browser shows "Installs @ at once."
- A text with `` `A\|B` `` becomes `` `A\\|B` ``. The cell ends there. All later cells move one place to the right, and the last one, the version, is gone.
- `binary:say `` `b` `` c` closes its code span too early.

The gate compares the page with its own renderer, so it calls the broken page current. No row of today has such a text. Rows of `cli.*` and of matchers will.

**Fix:** Refuse the text in the schema, so that the author sees it: a `<` outside a code span, and a backslash before a pipe. For `source`, take `binary:[^`]+`.

### WR-09: A key that stands twice in an object is dropped in silence

**File:** `scripts/parity-ledger.mjs:164-170`
**Issue:** `JSON.parse` keeps the last of two equal keys. A file with two `rows` lists gave exit 0. The first list, with a row of the state `nonsense`, was never read. A row with `"state": "gap", "requirement": "NOPE-1"` before its real fields passed too. A wrong merge of a long ledger file leaves such a form.

The pre-commit hook `check-json` refuses it (I ran it: "Duplicate key: a"), and the Lint workflow runs that hook. So a pull request is safe, and `npm run check`, which D-CPL1-07 names as the gate, is not.

**Fix:** Compare the file with its own data: `JSON.stringify(JSON.parse(content))` must equal the content without the whitespace outside of texts. Or read the file with `ts.parseJsonText` and refuse a repeated property name.

## Info

### IN-01: A large area cannot be committed

**File:** `.pre-commit-config.yaml:21-23`
**Issue:** `check-added-large-files` refuses a new file over 64 KB, and it does not exclude `parity/` or `docs/parity/`. Today's rows need 496 bytes each in the ledger and 385 on the page. So a file reaches the limit at about 130 rows, and sooner with long gap texts. About 1,000 rows in 15 files is 67 for each on average, but the hook input and output fields alone are about 300.
**Fix:** Split the hook fields over several files, or add `parity/` and `docs/parity/` to the `exclude`.

### IN-02: A gap version that does not exist never gets stale

**File:** `scripts/check-parity-ledger.mjs:145-156`
**Issue:** A gap of `pi-mcp-adapter` that was "read" at `99.0.0` gave exit 0. A slip such as `7.10.1` for `7.0.1` also stays above every raised floor, so the second look that D-CPL1-01 wants never comes.
**Fix:** The gate uses no network, so it cannot know the newest release. Refuse a major version above that of the floor, or say this limit in the header.

### IN-03: A shipped row can rest on one MCP implementation only

**File:** `scripts/parity-evidence.mjs:47-62`
**Issue:** The reader drops the tags. A row that cites only `@builtin-only` scenarios (82 tags in the suite) or only `@adapter-only` ones (139) is "Works", with no word about the other implementation. I read this in the code and planted no row.
**Fix:** Keep the tags. When every cited scenario belongs to one implementation, ask for the state `shipped-with-limit`.

### IN-04: An area named `readme` collides with the index on some disks

**File:** `scripts/parity-ledger.mjs:17`
**Issue:** The comment says that the pattern keeps a file from taking the page of the index. `parity/readme.json` passes the pattern and renders `docs/parity/readme.md`. On a disk that ignores case, such as the default on macOS, that is `README.md`. I read this in the code and could not try it on Linux.
**Fix:** Exclude the name: `/^(?!readme\.)[a-z0-9-]+\.json$/`.

---

_Reviewed: 2026-12-26T07:35:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
