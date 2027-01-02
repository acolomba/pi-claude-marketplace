# Phase 12 discussion log

## Model starts

| Option | Effect | Selected |
| --- | --- | --- |
| Explicit command tool | Keep file reads passive and support explicit command starts | Yes |
| Defer both | Keep the current model paths | No |
| Another explicit signal | Requires maintainer direction | No |

## Maintainer review

D-CPL12-01 through D-CPL12-06 record the six choices in PROJECT.md.

1. Execute and compare results only for explicit model command calls. Leave ordinary reads passive and defer the Skill tool.
2. Add an instruction in installed bodies only. Respect CLAUDE_CODE_DISABLE_ULTRATHINK=1 and preserve Pi effort.
3. Keep Pi’s native single-skill routing.
4. Keep the summary and recent messages after compaction without restoring old plugin content.
5. Keep forks text-only and document the image limitation and PDF bounds.
6. Skip inline patterns inside fenced scripts. Independent scans could otherwise execute an example after a veto.

## Decided autonomously

[auto] [References] — Q: "Where should attachment reads live?" → Selected: "MentionFileReader" (reversible technical — decided autonomously: existing local port)
