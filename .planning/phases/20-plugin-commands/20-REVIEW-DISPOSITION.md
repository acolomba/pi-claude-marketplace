# Review follow-up

| Finding | Change | Regression coverage |
| --- | --- | --- |
| CR-01 | Pass the requested address to the locked install and validate the source before a project fallback or option save. | install-flow-ledger and install-outcome replace the source after selection. |
| CR-02 | Leave the original arguments intact when a marketplace flag follows a missing option pair. | The install handler tests separate and joined marketplace flags. |
| CR-03 | Treat a false project setting as a visibility override when checking marketplace declarations in pending, apply and reset. | config-merge covers both layer orders and disable covers a project with a base marketplace. |
| CR-04 | Refuse to clear a local mask if the base layer still hides the plugin. | enable-disable tests the remaining base setting and required dependencies. |
| CR-05 | Select the local layer for an undeclared dependency in a local-only marketplace. | removal-preview and the disable scenario with an app and its library. |
| CR-06 | Use the qualified row ID and prefer the requested root regardless of sorting. | json-command and json.feature cover a dependency that sorts after its holder. |
| CR-07 | Fail the inventory if a consulted marketplace failed. | list-json and json.feature cover an unreadable catalog. |
| WR-01 | Report preparation failures before the first mutation. Hide raw state read errors. | removal-preview and the bulk disable handler test unreadable state and settings. |

The JSON install and enable handlers also suppress interactive option forms. Restoring a project override checks transitive required dependencies before changing visibility.

## Final maintainer review

The decisions D-CPL20-01 through D-CPL20-09 supersede the original proposals. The final branch excludes install shortcuts, command-level JSON, disk size, manage and errors. Findings about those implementations are historical. The retained startup and scoped controls have the limits recorded in D-CPL20-06 and D-CPL20-07.
