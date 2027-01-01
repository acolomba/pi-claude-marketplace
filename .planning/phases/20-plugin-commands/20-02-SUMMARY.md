---
phase: 20-plugin-commands
plan: "02"
subsystem: plugins
requirements-completed: []
---

# Machine output and inventory

The router captures an explicit JSON request through the command gates and handlers. The selected transport carries one result. Inventory can filter by state and measure data directories without traversing nested links.

## Verification

See 20-VALIDATION.md for the combined gate. Focused coverage includes json, list, list-filters, json-command and list-json.

## Remaining work

PCMD-02 and PCMD-03 retain ledger limits for the Pi transport, output fields and views.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
