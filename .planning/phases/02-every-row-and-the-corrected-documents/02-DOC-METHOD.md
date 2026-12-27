# How a document gets corrected

The document plans of this phase follow this file. A plan names its files, how many places are left in them, and what is special there. Where a plan says something else, the plan wins.

A document is done when `check` finds nothing left in it, and each new sentence says only what somebody read.

## 1. What changes, and what stays

Two kinds of places change:

- **A wrong claim.** `02-DOC-CLAIMS.md` lists 84 claims with their places, and `02-DOC-CLAIMS-MORE.md` adds five claims and a few places. The helper reads both lists, so you need not open them.
- **A gap that nobody confirmed.** The ledger has no row with the state `gap`. So a document no longer blames Pi or a companion for a gap, also at a place that the list does not name (D-CPL2-18).

These stay as they are:

- The state columns of the pages, also in a row whose text now names a limit, and every sentence that is right (D-CPL2-10). When the row itself is the wrong claim, take the row out or write a new one.
- The rows under `## Key Decisions` of `.planning/PROJECT.md`. The maintainer gets their list.
- The text of a dated report. It gets one line at its top.
- The code and the scenarios about HTTP 529 (claim 26) and the table of the model names (claim 48). They are faults of the program, and each has a requirement.
- `README.md` and its translations. No claim touches them.

## 2. The helper

It is no gate and it needs no network. Start it in the root of your worktree:

```bash
D=.planning/phases/02-every-row-and-the-corrected-documents/02-docs.mjs
node $D list <file or folder> ... [--after '<heading>']    # the places that are left, with claim and finding
node $D check <file or folder> ... [--after '<heading>']   # exits 1 and names each place that is left
node $D rows <word> ...                                    # the rows of the ledger that hold all the words
```

`--after` takes only what stands below one heading of the page. `list` prints about 24,000 characters at once. When it says that some are left, go on with the `--from` that it names.

The helper compares words. A place counts as corrected when its old words are gone. That proves a change, and not that the new words are right. You prove that. On the pages under `docs/`, `check` also refuses a state sign that changed, an id of the ledger that does not exist, and a link whose heading is gone.

## 3. One place after the other

1. Run `list`. It starts at the end of a file, so an edit moves no line that is still to come. Work in that order.
2. Never read a page whole: the hooks page alone has 404 KB. `sed -n '<line>p' <file>` prints one line, and a paragraph or a table row is one line.
3. Find out what is true **before** you write. The finding is the word of a research agent. Read the row of the ledger with `rows`, because its author read the scenarios and often the code. When no row says it, or the row and the finding differ, read the code. The companions are installed under `node_modules/.cache/optional-peers/node_modules/`.
4. Write the new sentence (section 4). Change only the wrong part of a long line.
5. When your reading shows that the old sentence is right, leave it. Say why in `02-kept/<phase and plan>.json`, for example `02-kept/02-17.json`: `[{ "claim": 19, "file": "<file>", "reason": "<what you read>" }]`. `check` prints these entries. The word "gap" never stays, also when the rest of the sentence is right.
6. `check`, until it exits 0.

Edit with a small script that replaces an exact old text by a new one and stops when the old text does not stand there exactly once. It is safer than `sed` in lines of several thousand characters.

## 4. The new sentence

It says what Claude Code does and what happens here, and it gives one reason. The ledger gives the reason:

| What the ledger holds | What the page says |
| --- | --- |
| A row or a limit with a decision | `Reason: a project decision (D-...).` |
| A row or a limit that a requirement will build | "Not built yet", with the id of the row in backticks |
| A row or a limit with PLDG-09, or with PHEV-16, which asks the maintainer to decide each event | "Not decided yet", with the id of the row in backticks |
| A shipped row without a limit, or a row with PLDG-10 | It works, so the page names no difference |

An example. Before: "Reason: a Pi capability gap. pi-mcp-adapter ignores the `_meta` of a tool, and this extension writes the entry before the tool list is known." After: "Not built yet (`mcp.meta.alwaysLoad`). pi-mcp-adapter ignores the `_meta` of a tool, and this extension writes the entry before the tool list is known."

- How Pi or a companion behaves stays on the page when it is still true, because it explains what the user sees. What goes is the claim that nobody can change the result.
- A page holds no "gap", no "gaps", and no word that only stands in for it. `check` refuses the first two.
- An id in backticks is an id of the ledger. `check` refuses one that the ledger does not hold.
- A page and a comment name no requirement, no phase, and no release that will bring something. The row of the ledger holds the requirement.
- Each page links to the ledger once, where it says how it marks a difference: `[parity ledger](parity/README.md)`. That sentence also stops naming a gap as a kind of reason.
- A heading changes only when it holds the word. Its links change in the same commit, also those of other pages: `git grep -n '#<old anchor>'`.
- Load the skill `simple-english`. The files are plain ASCII except for the signs that a page already uses, with `--` and no other dash.

## 5. A difference that the ledger does not hold

A page can describe a difference that no row and no limit names. The ledger is the place of record, so it gets the difference in the same commit:

1. Take the row whose capability the difference restricts. A difference is a limit of that row: one sentence and one reason, as section 4 of `02-METHOD.md` says. When the row is `open`, put the difference into its note.
2. The reason is the decision that the page cites, when the gate accepts it. Otherwise it is the requirement whose text covers it, or PLDG-07 when it can be built, or PLDG-09 when somebody has to decide.
3. When you see no way to build it, the reason is PLDG-09 too. Write into `settled` of the map which interfaces of which version you read. Never write a limit with `gap`: only a second reading decides that (D-CPL2-07).
4. Several differences of one kind are one limit. A detail that a plugin author would never meet needs no limit. The page then says it with no reason.
5. Run `02-area.mjs tidy <area>`, give the departure its `reason` in the map, run `02-area.mjs check <area>`, and render.

Edit only the ledger areas that your plan names. Other plans run beside yours.

## 6. Titles, comments, and texts that a user sees

- **The title of a scenario.** Rows cite a title letter by letter. Find them first: `grep -rnF '<old title>' parity docs`. Change the title, the rows, and the pages in one commit. Ids in a title stay. `npm run check:parity` finds a row that still cites the old title.
- **A comment in the code.** Read `.agents/skills/typescript-style/rules/comments.md`. A decision id stays. The commit hook then runs the unit tests of the file.
- **A text of the program.** Its words stand in unit tests, in scenarios, and in `docs/output-catalog.md`. Search for them in `test`, `features`, and `docs`, and change them in one commit. Each source file keeps 100% coverage by its own test file.

## 7. The commit and the SUMMARY

Section 10 of `02-METHOD.md` says how a commit works in this container. The fixer of the Markdown files pads tables and can change a line that you wrote, so run `check` once more after the fixers. A subject that fits: `docs: correct what the hooks page says about Pi`.

The SUMMARY holds, beside what the template asks for:

- What `check` prints for the files of the plan, with the kept claims.
- Each limit and note that you added to the ledger, with its reason.
- `## For the maintainer`: each changed text of the program with its old and new words, and each difference that you see no way to build.
- `## Wrong sentences`: what you met outside the files of your plan.
- `## Threat Flags`, also when the answer is "None".

The SUMMARYs of the area plans have a list `## Wrong sentences` too. Correct those that stand in the files of your plan:

```bash
grep -A30 '^## Wrong sentences' .planning/phases/02-every-row-and-the-corrected-documents/02-*-SUMMARY.md
```
