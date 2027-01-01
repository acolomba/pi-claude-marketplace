---
phase: "20"
slug: plugin-commands
status: pending-verification
---

# Plugin command security

| Boundary | Control | Evidence |
| --- | --- | --- |
| An address selects code to install | Parse option pairs before adding a marketplace. Recheck the requested source in the transaction, including user fallback. | install, install-catalog, install-flow-ledger and install-outcome tests |
| Command output can include settings | JSON projections select output fields. Raw marketplace settings and option values stay out of the inventory. Data measurements skip linked entries. | json-command, list-json and marketplace list tests |
| A shared project can influence user plugins | Only trusted projects can mask user resources. The project lock protects changes to the overlay. User records stay intact. | project-disables, enable-disable, discovery and hook tests |
| A deadline can interrupt a write | Existing autoapply consent still applies. Transfers receive an abort signal. The load awaits cleanup and a later explicit apply can retry. | reconcile/load, reconcile/apply and hosted-manifest-fetch tests |

A project override cannot isolate agents, workflows or persistent MCP registrations that another extension reads from shared files. No author command has permission here to write outside the existing roots.
