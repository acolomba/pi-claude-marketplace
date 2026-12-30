---
phase: 07-list-installed-plugin-options
status: passed
score: 3/3
requirements: [OPTCMD-04]
---
# Phase 7 verification

1. The bare command groups installed plugins by marketplace and scope. Scenarios cover disabled plugins, shared records and the empty result.
2. Both listings show titles below option keys. Invalid saved values show `{invalid}` and a reason. Tests distinguish unreadable data and check that values stay hidden.
3. The overview returns a plugins array. Schema and command tests preserve the targeted and save forms. Both READMEs have matching code blocks and links.

`npm run check` passed locally on `b560d279d` on 2026-12-28. Direct coverage produced 558 records. All 4,295 adapter and 354 built-in scenarios passed.
