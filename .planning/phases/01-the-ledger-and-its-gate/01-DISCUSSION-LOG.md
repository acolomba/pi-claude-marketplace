# Phase 1: The Ledger and Its Gate - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log keeps the alternatives.

**Date:** 2026-12-26
**Phase:** 01-the-ledger-and-its-gate
**Mode:** autonomous. Two questions were put to the maintainer, who declined the dialog: "no, no discussion. use /gsd-autonomous, collect questionable decisions in an untracked file under tmp/ for later review before opening a pr".

---

## May a row end as "not applicable"?

| Option | Description | Selected |
| --- | --- | --- |
| Yes, with the maintainer's approval | a reason in one sentence and an approved decision ID | ✓ (no answer from the maintainer) |
| Yes, with a reason only | the easiest place to hide a gap | |
| No, use declined | mixes "no meaning here" with "we chose not to" | |

## How does the ledger mark what is wanted but not built?

| Option | Description | Selected |
| --- | --- | --- |
| A `deferred` state with the maintainer's decision | D-CPL-03 says: "The ledger marks the rows as deferred with this ID, so they stay visible and are not counted as closed gaps" | ✓ (already decided) |
| `open` with a backlog ID | unbuilt rows can pile up with no decision | |
| Count them as declined | says no to something that was only put off | |

## Decided autonomously

[auto] [States] — Q: "One gap state or one for Pi and one for a companion?" → Selected: "One, with a list of packages" (reversible technical: a rename in the data and one table)
[auto] [Decisions] — Q: "What does the gate do with a decision status that it does not know?" → Selected: "Refuse it and name it" (reversible technical: one function)
[auto] [Open rows] — Q: "May a checked-off requirement carry an open row?" → Selected: "No" (reversible technical: one rule)
[auto] [Name check] — Q: "Is the check that a scenario names the capability part of the first version?" → Selected: "Yes" (reversible technical: one rule)
[auto] [Place] — Q: "Is PROJECT.md a build input?" → Selected: "No, a small hook of its own runs only this gate" (reversible technical: one hook)
[auto] [Pages] — Q: "Which words does a page use for the states?" → Selected: "Plain words" (reversible: one table)
