# Cross-screen layout review

2026-12-16. This review concerns the executable design prototype.

Claude Code 2.1.348 fullscreen evidence was checked in the saved 80×24 character
grid and by rendering the original ANSI recording in a passive xterm viewer.
The viewer had no live Claude connection or input forwarding. Evidence:
`claude-fullscreen-review.events.json` and
`/private/tmp/claude-flow-coverage/resize-80x24.json`.

The reference uses a two-column left margin, `⌕` before search, whitespace around
the search field, aligned two-line plugin entries, and a compact heading/tab row.
The fixture descriptions are short; the one-line truncation rule for this browser
is the user's explicit requirement, not an inferred upstream guarantee.

The prototype now applies those layout rules across Browse, Installed,
Marketplaces, Changes, Messages, and Settings. Root headings no longer repeat tab
names. Keyboard hints describe the current controls. Messages and reload feedback
precede pagination. Long plugin descriptions, marketplace sources, and message
bodies have reading views. Wrapped form options no longer add blank rows to every
other action. Compact details preserve room for navigation and scrollbar controls.

Pi's existing output grammar supplies icons and square-bracket scope notation:
`notification-grammar.ts` uses `● name [scope]` for registered marketplaces,
and the existing plugin status glyphs for plugin rows. Marketplace list keeps
Project and User records separate. These conventions remain intact; no third
scope or combined scope record was introduced.

The separate reviewer exercised all six root views, plugin and marketplace
details, forms, readers, removal confirmation, and message detail at 80×24 and
44×16. Parent browser inspection checked rendered spacing and alignment. Regression
checks cover all roots at 44×16, 80×24, and 100×32, plus keyboard and mouse operation
in xterm and the real Pi overlay. Production integration, dependency planning,
and real filesystem effects remain outside this prototype review.

Fetch eligibility was checked against Pi's fetch orchestrator: path sources and
warm SHA-pinned Git sources need no fetch; unpinned Git sources can still refresh.
The fixture models that distinction and recalculates labels and eligibility for
the selected scope and marketplace. Production must read actual scope-specific
cache state instead of using fixture fields.
