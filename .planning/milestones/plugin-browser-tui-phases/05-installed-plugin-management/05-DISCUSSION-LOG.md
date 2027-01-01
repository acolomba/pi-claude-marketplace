# Phase 5: Installed Plugin Management - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-26
**Phase:** 5-installed-plugin-management
**Areas discussed:** Enable and Disable, Update, Reinstall, Uninstall, Prune, While it runs

The maintainer asked for an autonomous run on 2026-12-23, with questionable decisions recorded for later review. No question was put to them. The approved prototype decides the visible interaction. The table lists what it leaves open or where this phase departs from it.

| Question | Selected | Alternatives |
|----------|----------|--------------|
| Does Keep data start on or off for Reinstall? | Off, with the warning beside it and the cursor on it | On, which is safer but differs from the typed command |
| Must Reinstall of one plugin ask at all? | Yes, always the form | At once, as in the prototype |
| What if more dependencies became unused after the question? | Refuse and show a new question | Remove what is unused now |
| One command or one for each plugin in a bulk update? | One typed command | One for each plugin, as in the batch install |
| Can an update be stopped? | No | A stop between two plugins |
| Where does the user see what Disable affects? | In Info and in the refusal | A question before the toggle |

All six are reversible technical choices and were decided autonomously.
