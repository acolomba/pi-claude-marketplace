# Deferred issues

## Resolved — Path-source name conflict after reload

The adapter scenario at `features/plugin/update.feature:67`, "A move onto the names of another plugin is refused and changes nothing", leaves `cascade marketplaces` unchecked in the After hook at `features/support/world.ts:2120`. The command and skill assertions pass. Review the pending result that reload emits after the refused rename.

This failed in the extra focused run on `534d1850e` (seed 404967) and in isolation with the production sources from `1786d7caf` (seed 911726). The plan changes Git version comparisons and leaves this path-source scenario alone.

Commit `d5038f522` checks the pending result after reload. All 21 steps passed in isolation, and the scenario passed again on `0d91114bd` with the other 271 adapter scenarios.
