# Phase 2: Search and Navigation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-23
**Phase:** 2-search-and-navigation
**Areas discussed:** Tabs and view state, Search, Scope and Filters, Text editing, Pointer and scrolling, Rows and Info

The maintainer asked for an autonomous run on 2026-12-23, with questionable decisions recorded for later review. No question was put to them. The approved prototype decides the visible interaction, so most areas had nothing left to choose.

---

## Tabs and view state

| Option | Description | Selected |
|--------|-------------|----------|
| Staged tabs | Pending, Messages and Settings appear with their content | ✓ |
| Six tabs now | Three tabs would open on a view with nothing to do | |
| Read-only versions now | Would move part of Phases 3 and 7 forward | |

**Notes:** The roadmap line named all six tabs. The staging rule that the maintainer approved on 2026-12-20 hides a view until it has working content, and it assigns message history to Phase 3 and Pending to Phase 7. The roadmap and requirement text now say which phase adds each tab.

## Search

| Option | Description | Selected |
|--------|-------------|----------|
| One tokenizer everywhere | Quotes work in every field | ✓ |
| Prototype's split for marketplaces | A quote is searched as a character | |

## Decided autonomously

[auto] [Tabs] — Q: "Do Pending, Messages and Settings appear now, as the roadmap line says?" → Selected: "No. They join the strip in the phase that fills them." (reversible technical — decided autonomously: adding a tab later is one entry in the tab list and its scenarios)
[auto] [Search] — Q: "Does marketplace search take quoted phrases, which the prototype does not?" → Selected: "Yes. One tokenizer serves every field." (reversible technical — decided autonomously: one call site, and the result differs only for a query that holds a quote)
[auto] [Keys] — Q: "What does ? do on a list before Help exists?" → Selected: "Nothing. The key stays reserved." (reversible technical — decided autonomously: one branch that Phase 8 replaces)
[auto] [Editing] — Q: "Does the editor include the Source field's own rules now?" → Selected: "No. Phase 6 adds them with the field." (reversible technical — decided autonomously: the editor is a separate module with its own tests)
[auto] [Structure] — Q: "Where does the new code go?" → Selected: "New modules beside plugin-browser.ts for the text editor, for the filtered and ranked list, and for pointer targets." (reversible technical — decided autonomously: internal file layout)
[auto] [Scale] — Q: "How is bounded formatting proved?" → Selected: "A unit test counts the records that a cursor move reads for display, at two catalog sizes. A script records timings, and no test asserts a time." (reversible technical — decided autonomously: test method only)

## Claude's Discretion

Implementation details that the decisions and the prototype leave open.

## Deferred Ideas

- Pending, Messages and Settings tabs, the Source field, install checkboxes and Help follow in their own phases.
