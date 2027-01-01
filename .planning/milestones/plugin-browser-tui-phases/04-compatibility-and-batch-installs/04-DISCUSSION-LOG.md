# Phase 4: Compatibility and Batch Installs - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-25
**Phase:** 4-compatibility-and-batch-installs
**Areas discussed:** The offer of one plugin, Partial and remote plugins, The selection, The batch, While it runs

The maintainer asked for an autonomous run on 2026-12-23, with questionable decisions recorded for later review. No question was put to them. The approved prototype decides the visible interaction. The table lists what it leaves open or where this phase departs from it.

| Question | Selected | Alternatives |
|----------|----------|--------------|
| Can a batch be stopped? | Yes, between two plugins | No; also inside an install, with rollback |
| Does a batch go on after the browser closed? | The running plugin finishes, the others do not start | The whole batch finishes |
| Does Partial that was checked before a download cover what the download finds? | No, the form shows it once and asks again | Yes, as in the prototype and the typed command |
| One transaction or one command for each plugin? | One for each plugin | All or nothing |
| Which mark has a batch in which some failed? | The error mark, with the installed ones named | The success mark with a note |

All five are reversible technical choices and were decided autonomously.
