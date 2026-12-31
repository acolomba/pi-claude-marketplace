# Marketplace management follow-up

## Resolved on 2026-12-28 | J7-moved lost the MCP component after Escape

The clean adapter run in `/var/tmp/pbt/0605/proofFinal/green-adapter.log` failed at `features/plugin/tui/install-partial.feature:427`. After the form showed the new unsupported MCP server, Escape returned to a page with only `Components: Skills`. The status still said partially available. The expected line includes `unsupported: MCP server: live`.

The case passed in the two tracer runs, the earlier full run and a focused rerun in `/var/tmp/pbt/0605/j7alone` (21 steps). It failed again in `/var/tmp/pbt/p6-cdedb2c4b/green-adapter.log`. The read that `c4269e60a` added for the detail page could finish after the user pressed Escape. The form already had the new offer.

The PBC-05 unit test held the detail read open and reproduced the stale components on `cdedb2c4b`. Now `renewForm` gives the matching detail page the new offer before it shows the form. The browser keeps an installed copy's own details. Both cases passed with the read still pending at Escape.

On Node 26.15.1, direct coverage passed for `plugin-browser.ts` (1,765 tests, 100% of lines, branches and functions). All 321 browse handler tests passed. The scenario at `install-partial.feature:374` passed alone under both MCP profiles. The focused run of `browse.feature` and `install-partial.feature` passed 15 scenarios and 316 steps under adapter, and 5 scenarios and 108 steps under builtin.
