# Marketplace management follow-up

## J7-moved intermittently loses the MCP component after Escape

The clean adapter run in `/var/tmp/pbt/0605/proofFinal/green-adapter.log` failed at `features/plugin/tui/install-partial.feature:427`. After the form showed the new unsupported MCP server, Escape returned to a page with only `Components: Skills`. The status still said partially available. The expected line includes `unsupported: MCP server: live`.

The case passed in the two tracer runs, the earlier full run and a focused rerun in `/var/tmp/pbt/0605/j7alone` (21 steps). Check the order of the detail and form reads around the refresh in `c4269e60a` if this recurs. The cause remains unconfirmed.
