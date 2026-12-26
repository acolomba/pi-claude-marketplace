# Phase 3: Release Check - Discussion Log

> For people only. Planning reads 03-CONTEXT.md.

**Date:** 2026-12-26
**Mode:** autonomous. The maintainer asked for no discussion, so each question got the recommended answer.

| Question | Options | Taken |
| --- | --- | --- |
| How does the maintainer learn of a finding? | A red run; an issue; a pull request with rows | A red run, with no write permission |
| Where stands a capability of a later release until it is built? | An `open` row with a BACKLOG ID; declined; a gap | An `open` row. The BACKLOG ID is a question for the maintainer and work of Phase 24 |
| What makes the run red? | Every new release; only a difference | Only a difference. 14 versions came in 15 days |
| Does a changed type text count? | Yes; no | Yes, until a person raises the baseline |
| Where stands the baseline? | `parity/`; `scripts/` | `scripts/`, because the gate refuses other files in `parity/` |
